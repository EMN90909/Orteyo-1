import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";

const stepSchema = z.object({
  blockType: z.enum(["WELCOME", "PERSONAL_INFO", "DOCUMENT_UPLOAD", "DOCUMENT_SCAN", "SELFIE_CAPTURE", "LIVENESS_CHECK", "ADDRESS_INFO", "BUSINESS_INFO", "REVIEW", "SUCCESS", "REJECTION", "CUSTOM_CONTENT"]),
  title: z.string().min(1),
  subtitle: z.string().optional().nullable(),
  required: z.boolean().default(true),
  configJson: z.string().max(12000).default("{}").refine((raw) => {
    try { const value = JSON.parse(raw); return value !== null && typeof value === "object" && !Array.isArray(value); }
    catch { return false; }
  }, "Step configuration must be a valid JSON object."),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to edit workflows." }, { status: 409 });
  if (!hasPermission(ctx.role, "flows:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const flow = await prisma.verificationFlow.findFirst({
    where: { id, organizationId: ctx.organization.id, projectId: ctx.project.id },
    include: { versions: { orderBy: { versionNumber: "desc" }, include: { steps: { orderBy: { stepOrder: "asc" } } } } },
  });
  if (!flow) return NextResponse.json({ error: "Flow not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });

  if (body.action === "restore_version") {
    const parsedRestore = z.object({ versionId: z.string().min(1) }).safeParse(body);
    if (!parsedRestore.success) return NextResponse.json({ error: "Choose a workflow version to restore." }, { status: 400 });
    const source = flow.versions.find((version) => version.id === parsedRestore.data.versionId);
    if (!source) return NextResponse.json({ error: "That version does not belong to this workflow." }, { status: 404 });
    const restored = await prisma.$transaction(async (tx) => {
      const newest = await tx.verificationFlowVersion.findFirst({ where: { flowId: flow.id }, orderBy: { versionNumber: "desc" } });
      const version = await tx.verificationFlowVersion.create({
        data: { flowId: flow.id, versionNumber: (newest?.versionNumber ?? 0) + 1, status: "DRAFT", brandingJson: source.brandingJson, steps: { create: source.steps.map(({ blockType, title, subtitle, required, configJson, stepOrder }) => ({ blockType, title, subtitle, required, configJson, stepOrder })) } },
      });
      await tx.verificationFlow.update({ where: { id: flow.id }, data: { status: "DRAFT" } });
      return version;
    });
    await writeAuditLog({ organizationId: ctx.organization.id, userId: ctx.user.id, action: "flow.version_restored", resourceType: "VerificationFlow", resourceId: flow.id, metadata: { sourceVersion: source.versionNumber, restoredAs: restored.versionNumber } });
    const updated = await prisma.verificationFlow.findUnique({
      where: { id: flow.id },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          include: { steps: { orderBy: { stepOrder: "asc" } } },
        },
      },
    });
    return NextResponse.json({ flow: updated });
  }

  if (body.action === "publish") {
    if (!hasPermission(ctx.role, "flows:publish")) {
      return NextResponse.json({ error: "Forbidden to publish flows" }, { status: 403 });
    }
    const latest = flow.versions[0];
    if (!latest) return NextResponse.json({ error: "No version to publish" }, { status: 400 });
    if (latest.steps.length === 0) return NextResponse.json({ error: "Add at least one step before publishing." }, { status: 400 });

    await prisma.$transaction([
      prisma.verificationFlowVersion.update({
        where: { id: latest.id },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      }),
      prisma.verificationFlow.update({
        where: { id: flow.id },
        data: { status: "PUBLISHED", activeVersionId: latest.id },
      }),
    ]);

    await writeAuditLog({
      organizationId: ctx.organization.id,
      userId: ctx.user.id,
      action: "flow.published",
      resourceType: "VerificationFlow",
      resourceId: flow.id,
      metadata: { versionNumber: latest.versionNumber },
    });

    const updated = await prisma.verificationFlow.findUnique({
      where: { id: flow.id },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          include: { steps: { orderBy: { stepOrder: "asc" } } },
        },
      },
    });
    return NextResponse.json({ flow: updated });
  }

  const parsed = z
    .object({
      name: z.string().min(2).optional(),
      description: z.string().max(300).optional(),
      brandingJson: z.string().max(12000).optional().refine((raw) => {
        if (raw === undefined) return true;
        try { const value = JSON.parse(raw); return value !== null && typeof value === "object" && !Array.isArray(value); }
        catch { return false; }
      }, "Brand settings must be a valid JSON object."),
      steps: z.array(stepSchema).max(60).optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid flow update" }, { status: 400 });
  }

  for (const [index, step] of (parsed.data.steps ?? []).entries()) {
    try {
      const config = JSON.parse(step.configJson) as { conditionalNavigation?: { successStepOrder?: number; failureStepOrder?: number } };
      for (const destination of [config.conditionalNavigation?.successStepOrder, config.conditionalNavigation?.failureStepOrder]) {
        if (destination !== undefined && (!Number.isInteger(destination) || destination < 0 || destination >= parsed.data.steps!.length || destination === index)) {
          return NextResponse.json({ error: `Step ${index + 1} has a conditional destination outside this workflow.` }, { status: 400 });
        }
      }
    } catch { return NextResponse.json({ error: `Step ${index + 1} has invalid configuration JSON.` }, { status: 400 }); }
  }

  await prisma.$transaction(async (tx) => {
    const latest = await tx.verificationFlowVersion.findFirst({ where: { flowId: flow.id }, orderBy: { versionNumber: "desc" }, include: { steps: { orderBy: { stepOrder: "asc" } } } });
    const hasContentChanges = parsed.data.steps !== undefined || parsed.data.brandingJson !== undefined;
    if (hasContentChanges) {
      const snapshotSteps = parsed.data.steps ?? (latest?.steps ?? []).map(({ blockType, title, subtitle, required, configJson }) => ({ blockType, title, subtitle, required, configJson }));
      await tx.verificationFlowVersion.create({
        data: {
          flowId: flow.id,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          status: "DRAFT",
          brandingJson: parsed.data.brandingJson ?? latest?.brandingJson ?? "{}",
          steps: { create: snapshotSteps.map((step, stepOrder) => ({ stepOrder, blockType: step.blockType, title: step.title, subtitle: step.subtitle ?? "", required: step.required, configJson: step.configJson })) },
        },
      });
    }
    if (parsed.data.name || parsed.data.description !== undefined) {
      await tx.verificationFlow.update({ where: { id: flow.id }, data: { ...(parsed.data.name ? { name: parsed.data.name } : {}), ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}) } });
    }
  });

  await writeAuditLog({ organizationId: ctx.organization.id, userId: ctx.user.id, action: "flow.draft_saved", resourceType: "VerificationFlow", resourceId: flow.id });

  const updated = await prisma.verificationFlow.findUnique({
    where: { id: flow.id },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        include: { steps: { orderBy: { stepOrder: "asc" } } },
      },
    },
  });

  return NextResponse.json({ flow: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to edit workflows." }, { status: 409 });
  if (!hasPermission(ctx.role, "flows:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await context.params;
  await prisma.verificationFlow.deleteMany({
    where: { id, organizationId: ctx.organization.id, projectId: ctx.project.id },
  });
  return NextResponse.json({ deleted: true });
}
