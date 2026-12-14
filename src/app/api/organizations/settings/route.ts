import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { destroySession, getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { cleanupExpiredDocuments } from "@/lib/storage/adapter";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [org, auditLogs] = await Promise.all([
    prisma.organization.findUnique({ where: { id: ctx.organization.id } }),
    prisma.auditLog.findMany({
      where: { organizationId: ctx.organization.id },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
  ]);

  return NextResponse.json({ organization: org, auditLogs });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.organizationRole) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(ctx.organizationRole, "org:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  if (body.action === "run_retention_cleanup") {
    const result = await cleanupExpiredDocuments();
    await writeAuditLog({
      organizationId: ctx.organization.id,
      userId: ctx.user.id,
      action: "storage.retention_cleanup",
      resourceType: "VerificationDocument",
      metadata: result,
    });
    return NextResponse.json(result);
  }

  const parsed = z
    .object({
      name: z.string().min(2).max(80).optional(),
      country: z.string().min(2).max(4).optional(),
      website: z.string().max(200).optional(),
      retentionDays: z.number().int().min(1).max(365).optional(),
      cacheTtlHours: z.number().int().min(1).max(8760).optional(),
      defaultEnvironment: z.enum(["DEVELOPMENT", "PRODUCTION"]).optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings" }, { status: 400 });
  }

  const updated = await prisma.organization.update({
    where: { id: ctx.organization.id },
    data: parsed.data,
  });

  await writeAuditLog({
    organizationId: ctx.organization.id,
    userId: ctx.user.id,
    action: "organization.settings_updated",
    resourceType: "Organization",
    resourceId: updated.id,
  });

  return NextResponse.json({ organization: updated });
}

export async function DELETE() {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await prisma.user.update({
    where: { id: ctx.user.id },
    data: {
      deletedAt: new Date(),
      email: `deleted_${ctx.user.id}@deleted.orteyo.local`,
      name: "Deleted User",
    },
  });
  await destroySession();
  return NextResponse.json({ deleted: true });
}
