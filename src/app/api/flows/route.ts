import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";

const DEFAULT_STEPS = [
  {
    stepOrder: 0,
    blockType: "WELCOME",
    title: "Verify your identity",
    subtitle: "This takes less than 2 minutes and keeps your account secure.",
    required: true,
    configJson: JSON.stringify({ buttonLabel: "Continue", showPrivacyNotice: true }),
  },
  {
    stepOrder: 1,
    blockType: "DOCUMENT_UPLOAD",
    title: "Upload government ID",
    subtitle: "Passport, National ID, or Driving Licence.",
    required: true,
    configJson: JSON.stringify({
      acceptedDocuments: ["PASSPORT", "NATIONAL_ID", "DRIVING_LICENCE"],
    }),
  },
  {
    stepOrder: 2,
    blockType: "SELFIE_CAPTURE",
    title: "Take a live selfie",
    subtitle: "Position your face clearly inside the frame.",
    required: true,
    configJson: JSON.stringify({ requireLiveCamera: true }),
  },
  {
    stepOrder: 3,
    blockType: "LIVENESS_CHECK",
    title: "Liveness verification",
    subtitle: "Follow the brief prompt to confirm you are present.",
    required: true,
    configJson: JSON.stringify({ challengeType: "ACTIVE_HEAD_TURN" }),
  },
  {
    stepOrder: 4,
    blockType: "SUCCESS",
    title: "Verification submitted",
    subtitle: "We are finalizing your verification results.",
    required: true,
    configJson: JSON.stringify({ redirectUrl: "" }),
  },
];

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to manage workflows." }, { status: 409 });

  const flows = await prisma.verificationFlow.findMany({
    where: { organizationId: ctx.organization.id, projectId: ctx.project.id },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        include: {
          steps: { orderBy: { stepOrder: "asc" } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ flows });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to create workflows." }, { status: 409 });
  if (!hasPermission(ctx.role, "flows:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === "duplicate" && typeof body.flowId === "string") {
    const source = await prisma.verificationFlow.findFirst({
      where: { id: body.flowId, organizationId: ctx.organization.id, projectId: ctx.project.id },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
          include: { steps: { orderBy: { stepOrder: "asc" } } },
        },
      },
    });
    if (!source) return NextResponse.json({ error: "Flow not found" }, { status: 404 });

    const latestVersion = source.versions[0];
    const copy = await prisma.verificationFlow.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: ctx.project.id,
        name: `${source.name} (Copy)`,
        slug: `${source.slug}-copy-${randomToken(2)}`,
        description: source.description,
        targetType: source.targetType,
        status: "DRAFT",
        versions: {
          create: {
            versionNumber: 1,
            status: "DRAFT",
            brandingJson: latestVersion?.brandingJson ?? "{}",
            steps: {
              create: (latestVersion?.steps ?? DEFAULT_STEPS).map((s, idx) => ({
                stepOrder: idx,
                blockType: s.blockType,
                title: s.title,
                subtitle: s.subtitle ?? "",
                required: s.required,
                configJson: s.configJson,
              })),
            },
          },
        },
      },
      include: { versions: { include: { steps: { orderBy: { stepOrder: "asc" } } } } },
    });

    return NextResponse.json({ flow: copy }, { status: 201 });
  }

  const parsed = z
    .object({
      name: z.string().min(2).max(80),
      description: z.string().max(300).optional(),
      targetType: z.enum(["INDIVIDUAL", "BUSINESS", "HYBRID"]).default("INDIVIDUAL"),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid flow payload" }, { status: 400 });
  }

  const slugBase = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);

  const flow = await prisma.verificationFlow.create({
    data: {
      organizationId: ctx.organization.id,
      projectId: ctx.project.id,
      name: parsed.data.name.trim(),
      slug: `${slugBase || "flow"}-${randomToken(2)}`,
      description: parsed.data.description ?? "",
      targetType: parsed.data.targetType,
      status: "DRAFT",
      versions: {
        create: {
          versionNumber: 1,
          status: "DRAFT",
          brandingJson: JSON.stringify({
            primaryColor: "#E34B55",
            accentColor: "#A855F7",
            backgroundColor: "#090B10",
            fontFamily: "Inter",
            buttonStyle: "rounded",
            language: "en",
            logoUrl: "",
          }),
          steps: {
            create: DEFAULT_STEPS,
          },
        },
      },
    },
    include: {
      versions: {
        include: { steps: { orderBy: { stepOrder: "asc" } } },
      },
    },
  });

  await writeAuditLog({
    organizationId: ctx.organization.id,
    userId: ctx.user.id,
    action: "flow.created",
    resourceType: "VerificationFlow",
    resourceId: flow.id,
  });

  return NextResponse.json({ flow }, { status: 201 });
}
