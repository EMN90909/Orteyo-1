import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { randomToken, sha256Hex } from "@/lib/crypto";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(ctx.role, "api_keys:read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to manage API keys." }, { status: 409 });

  const keys = await prisma.apiKey.findMany({
    where: { organizationId: ctx.organization.id, projectId: ctx.project.id },
    select: {
      id: true,
      name: true,
      environment: true,
      keyPrefix: true,
      last4: true,
      scopes: true,
      lastUsedAt: true,
      revokedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ keys });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(ctx.role, "api_keys:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to manage API keys." }, { status: 409 });

  const body = await req.json();

  if (body.action === "rotate" && typeof body.keyId === "string") {
    const existing = await prisma.apiKey.findFirst({
      where: { id: body.keyId, organizationId: ctx.organization.id, projectId: ctx.project.id, revokedAt: null },
    });
    if (!existing) return NextResponse.json({ error: "Key not found" }, { status: 404 });

    const prefix = existing.environment === "PRODUCTION" ? "ort_live_" : "ort_test_";
    const secret = `${prefix}${randomToken(24)}`;

    const [, created] = await prisma.$transaction([
      prisma.apiKey.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      }),
      prisma.apiKey.create({
        data: {
          organizationId: ctx.organization.id,
          projectId: ctx.project.id,
          createdById: ctx.user.id,
          name: existing.name,
          environment: existing.environment,
          keyPrefix: prefix,
          keyHash: sha256Hex(secret),
          last4: secret.slice(-4),
          scopes: existing.scopes,
        },
      }),
    ]);

    await writeAuditLog({
      organizationId: ctx.organization.id,
      userId: ctx.user.id,
      action: "api_key.rotated",
      resourceType: "ApiKey",
      resourceId: created.id,
    });

    return NextResponse.json({ key: created, secret }, { status: 201 });
  }

  const parsed = z
    .object({
      name: z.string().min(2).max(60),
      environment: z.enum(["DEVELOPMENT", "PRODUCTION"]).default("DEVELOPMENT"),
      scopes: z.string().optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid API key payload" }, { status: 400 });
  }

  const prefix = parsed.data.environment === "PRODUCTION" ? "ort_live_" : "ort_test_";
  const secret = `${prefix}${randomToken(24)}`;

  const key = await prisma.apiKey.create({
    data: {
      organizationId: ctx.organization.id,
      projectId: ctx.project.id,
      createdById: ctx.user.id,
      name: parsed.data.name.trim(),
      environment: parsed.data.environment,
      keyPrefix: prefix,
      keyHash: sha256Hex(secret),
      last4: secret.slice(-4),
      scopes:
        parsed.data.scopes ||
        "verifications:read,verifications:write,flows:read,flows:write,webhooks:write",
    },
    select: {
      id: true,
      name: true,
      environment: true,
      keyPrefix: true,
      last4: true,
      scopes: true,
      createdAt: true,
    },
  });

  await writeAuditLog({
    organizationId: ctx.organization.id,
    userId: ctx.user.id,
    action: "api_key.created",
    resourceType: "ApiKey",
    resourceId: key.id,
    metadata: { environment: key.environment },
  });

  return NextResponse.json({ key, secret }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to manage API keys." }, { status: 409 });
  if (!hasPermission(ctx.role, "api_keys:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  await prisma.apiKey.updateMany({
    where: { id, organizationId: ctx.organization.id, projectId: ctx.project.id },
    data: { revokedAt: new Date() },
  });

  await writeAuditLog({
    organizationId: ctx.organization.id,
    userId: ctx.user.id,
    action: "api_key.revoked",
    resourceType: "ApiKey",
    resourceId: id,
  });

  return NextResponse.json({ revoked: true });
}
