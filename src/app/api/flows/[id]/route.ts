import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";

const stepSchema = z.object({
  blockType: z.string(),
  title: z.string().min(1),
  subtitle: z.string().optional().nullable(),
  required: z.boolean().default(true),
  configJson: z.string().default("{}"),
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
    include: { versions: { orderBy: { versionNumber: "desc" } } },
  });
  if (!flow) return NextResponse.json({ error: "Flow not found" }, { status: 404 });

  const body = await req.json();

  if (body.action === "publish") {
    if (!hasPermission(ctx.role, "flows:publish")) {
      return NextResponse.json({ error: "Forbidden to publish flows" }, { status: 403 });
    }
    const latest = flow.versions[0];
    if (!latest) return NextResponse.json({ error: "No version to publish" }, { status: 400 });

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
      description: z.string().optional(),
      brandingJson: z.string().optional(),
      steps: z.array(stepSchema).optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid flow update" }, { status: 400 });
  }

  const latest = flow.versions[0];
  let targetVersionId = latest?.id;

  // If latest version is already published, create a new draft version
  if (!latest || latest.status === "PUBLISHED") {
    const newVersion = await prisma.verificationFlowVersion.create({
      data: {
        flowId: flow.id,
        versionNumber: (latest?.versionNumber ?? 0) + 1,
        status: "DRAFT",
        brandingJson: parsed.data.brandingJson ?? latest?.brandingJson ?? "{}",
      },
    });
    targetVersionId = newVersion.id;
  } else if (parsed.data.brandingJson) {
    await prisma.verificationFlowVersion.update({
      where: { id: latest.id },
      data: { brandingJson: parsed.data.brandingJson },
    });
  }

  if (parsed.data.steps && targetVersionId) {
    await prisma.verificationStep.deleteMany({ where: { flowVersionId: targetVersionId } });
    await prisma.verificationStep.createMany({
      data: parsed.data.steps.map((s, idx) => ({
        flowVersionId: targetVersionId!,
        stepOrder: idx,
        blockType: s.blockType,
        title: s.title,
        subtitle: s.subtitle ?? "",
        required: s.required,
        configJson: s.configJson,
      })),
    });
  }

  if (parsed.data.name || parsed.data.description !== undefined) {
    await prisma.verificationFlow.update({
      where: { id: flow.id },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      },
    });
  }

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
