import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { callConfiguredLlm, resolveAiProviderConfig } from "@/lib/services/charlotte-ai";
import { randomToken } from "@/lib/crypto";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to use Charlotte AI." }, { status: 409 });

  const [providerConfig, conversations] = await Promise.all([
    resolveAiProviderConfig(ctx.organization.id),
    prisma.aiConversation.findMany({
      where: { organizationId: ctx.organization.id, projectId: ctx.project.id, userId: ctx.user.id },
      include: { messages: { orderBy: { createdAt: "asc" } } },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
  ]);

  return NextResponse.json({
    configured: providerConfig.configured,
    provider: providerConfig.provider,
    model: providerConfig.model ?? null,
    conversations,
  });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to use Charlotte AI." }, { status: 409 });
  if (!hasPermission(ctx.role, "ai:use")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  // Controlled action: apply confirmed draft flow suggested by Charlotte AI
  if (body.action === "confirm_create_flow") {
    if (!hasPermission(ctx.role, "flows:write")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const flowSchema = z.object({
      name: z.string().min(2),
      targetType: z.enum(["INDIVIDUAL", "BUSINESS", "HYBRID"]).default("INDIVIDUAL"),
      steps: z.array(
        z.object({
          blockType: z.string(),
          title: z.string(),
          subtitle: z.string().optional(),
          required: z.boolean().default(true),
        })
      ),
    });
    const parsedFlow = flowSchema.safeParse(body.flow);
    if (!parsedFlow.success) {
      return NextResponse.json({ error: "Invalid flow draft" }, { status: 400 });
    }

    const created = await prisma.verificationFlow.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: ctx.project.id,
        name: parsedFlow.data.name,
        slug: `ai-flow-${randomToken(2)}`,
        description: "Created via Charlotte AI (Draft — requires manual publish)",
        targetType: parsedFlow.data.targetType,
        status: "DRAFT",
        versions: {
          create: {
            versionNumber: 1,
            status: "DRAFT",
            steps: {
              create: parsedFlow.data.steps.map((s, idx) => ({
                stepOrder: idx,
                blockType: s.blockType,
                title: s.title,
                subtitle: s.subtitle ?? "",
                required: s.required,
              })),
            },
          },
        },
      },
    });

    await writeAuditLog({
      organizationId: ctx.organization.id,
      userId: ctx.user.id,
      actorType: "AI",
      action: "ai.flow_draft_created",
      resourceType: "VerificationFlow",
      resourceId: created.id,
    });

    return NextResponse.json({ flow: created }, { status: 201 });
  }

  const providerConfig = await resolveAiProviderConfig(ctx.organization.id);
  if (!providerConfig.configured) {
    return NextResponse.json(
      {
        error: "AI provider not configured",
        setupRequired: true,
        message:
          "Configure OpenAI, Anthropic Claude, or Google Gemini in Provider settings or through environment variables to activate Charlotte AI.",
      },
      { status: 412 }
    );
  }

  const parsed = z
    .object({
      conversationId: z.string().optional(),
      message: z.string().min(1).max(2000),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  let conversation = parsed.data.conversationId
    ? await prisma.aiConversation.findFirst({
        where: {
          id: parsed.data.conversationId,
          organizationId: ctx.organization.id,
          projectId: ctx.project.id,
          userId: ctx.user.id,
        },
        include: { messages: { orderBy: { createdAt: "asc" } } },
      })
    : null;

  if (!conversation) {
    conversation = await prisma.aiConversation.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: ctx.project.id,
        userId: ctx.user.id,
        title: parsed.data.message.slice(0, 60),
      },
      include: { messages: true },
    });
  }

  await prisma.aiMessage.create({
    data: {
      conversationId: conversation.id,
      role: "user",
      content: parsed.data.message,
    },
  });

  // Gather safe project context (never raw identity documents)
  const [flows, recentVerifications, webhooks] = await Promise.all([
    prisma.verificationFlow.findMany({
      where: { organizationId: ctx.organization.id, projectId: ctx.project.id },
      select: { id: true, name: true, status: true, targetType: true },
    }),
    prisma.verification.findMany({
      where: { organizationId: ctx.organization.id, projectId: ctx.project.id },
      select: {
        reference: true,
        type: true,
        status: true,
        riskScore: true,
        riskIndicatorsJson: true,
        servedFromCache: true,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.webhook.findMany({
      where: { organizationId: ctx.organization.id, projectId: ctx.project.id },
      select: { url: true, isActive: true, eventsJson: true },
    }),
  ]);

  const systemPrompt = `You are Charlotte AI, Orteyo's built-in verification infrastructure assistant.
Organization: ${ctx.organization.name} (${ctx.organization.country}).
Project: ${ctx.project.name} (${ctx.project.slug}).
Current Flows: ${JSON.stringify(flows)}
Recent Verifications (metadata only, no raw documents): ${JSON.stringify(recentVerifications)}
Configured Webhooks: ${JSON.stringify(webhooks)}

Rules:
- Never claim a verification passed or a document is authentic without provider results.
- Never fabricate API keys or secrets.
- Help users design verification flows, troubleshoot failed/needs-review verifications, configure webhooks, and write Orteyo REST API integration code.
- If the user asks to create a new verification flow, include a JSON block fenced with \`\`\`orteyo-flow containing { "name": "...", "targetType": "INDIVIDUAL"|"BUSINESS"|"HYBRID", "steps": [{ "blockType": "WELCOME"|"DOCUMENT_UPLOAD"|"SELFIE_CAPTURE"|"LIVENESS_CHECK"|"BUSINESS_INFO"|"REVIEW"|"SUCCESS", "title": "...", "subtitle": "...", "required": true }] } so the dashboard can offer a one-click confirmation button to save it as a DRAFT.`;

  const history = [
    ...conversation.messages.map((m) => ({
      role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
      content: m.content,
    })),
    { role: "user" as const, content: parsed.data.message },
  ];

  try {
    const reply = await callConfiguredLlm({
      config: providerConfig,
      systemPrompt,
      messages: history.slice(-12),
    });

    const assistantMsg = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: reply,
      },
    });

    return NextResponse.json({
      conversationId: conversation.id,
      message: assistantMsg,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI request failed" },
      { status: 502 }
    );
  }
}
