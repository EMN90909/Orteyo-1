import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { randomToken, sha256Hex } from "@/lib/crypto";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.organizationRole) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [members, invitations] = await Promise.all([
    prisma.organizationMember.findMany({
      where: { organizationId: ctx.organization.id },
      include: {
        user: { select: { id: true, name: true, email: true, emailVerifiedAt: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.invitation.findMany({
      where: { organizationId: ctx.organization.id, acceptedAt: null },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return NextResponse.json({ members, invitations });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.organizationRole) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();

  if (body.action === "accept_invitation") {
    const token = String(body.token || "");
    const tokenHash = sha256Hex(token);
    const inv = await prisma.invitation.findUnique({ where: { tokenHash } });
    if (!inv || inv.acceptedAt || inv.expiresAt < new Date() || inv.email.toLowerCase() !== ctx.user.email.toLowerCase()) {
      return NextResponse.json({ error: "Invalid or expired invitation." }, { status: 400 });
    }
    await prisma.$transaction(async (tx) => {
      await tx.organizationMember.upsert({
        where: {
          organizationId_userId: {
            organizationId: inv.organizationId,
            userId: ctx.user.id,
          },
        },
        create: {
          organizationId: inv.organizationId,
          userId: ctx.user.id,
          role: inv.role,
        },
        update: { role: inv.role },
      });
      if (inv.projectId) await tx.projectMember.upsert({
        where: { projectId_userId: { projectId: inv.projectId, userId: ctx.user.id } },
        create: { projectId: inv.projectId, userId: ctx.user.id, role: inv.role },
        update: { role: inv.role },
      });
      await tx.invitation.update({
        where: { id: inv.id },
        data: { acceptedAt: new Date() },
      });
    });
    return NextResponse.json({ accepted: true, organizationId: inv.organizationId, projectId: inv.projectId });
  }

  if (!hasPermission(ctx.organizationRole, "team:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (body.action === "update_role") {
    const parsed = z
      .object({
        memberId: z.string(),
        role: z.enum(["OWNER", "ADMIN", "DEVELOPER", "ANALYST", "VIEWER"]),
      })
      .safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

    const updated = await prisma.organizationMember.updateMany({
      where: { id: parsed.data.memberId, organizationId: ctx.organization.id },
      data: { role: parsed.data.role },
    });

    await writeAuditLog({
      organizationId: ctx.organization.id,
      userId: ctx.user.id,
      action: "team.role_updated",
      resourceType: "OrganizationMember",
      resourceId: parsed.data.memberId,
      metadata: { role: parsed.data.role },
    });

    return NextResponse.json({ updated: updated.count > 0 });
  }

  const parsed = z
    .object({
      email: z.string().email(),
      role: z.enum(["ADMIN", "DEVELOPER", "ANALYST", "VIEWER"]),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid invitation payload" }, { status: 400 });
  }

  const rawToken = randomToken(24);
  const invitation = await prisma.invitation.create({
    data: {
      organizationId: ctx.organization.id,
      email: parsed.data.email.toLowerCase().trim(),
      role: parsed.data.role,
      tokenHash: sha256Hex(rawToken),
      invitedById: ctx.user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await writeAuditLog({
    organizationId: ctx.organization.id,
    userId: ctx.user.id,
    action: "team.invited",
    resourceType: "Invitation",
    resourceId: invitation.id,
    metadata: { email: invitation.email, role: invitation.role },
  });

  return NextResponse.json(
    {
      invitation,
      devInviteToken: process.env.NODE_ENV !== "production" ? rawToken : undefined,
    },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.organizationRole) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(ctx.organizationRole, "team:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const memberId = req.nextUrl.searchParams.get("memberId");
  const invitationId = req.nextUrl.searchParams.get("invitationId");

  if (memberId) {
    await prisma.organizationMember.deleteMany({
      where: {
        id: memberId,
        organizationId: ctx.organization.id,
        NOT: { role: "OWNER" },
      },
    });
    return NextResponse.json({ deleted: true });
  }

  if (invitationId) {
    await prisma.invitation.deleteMany({
      where: { id: invitationId, organizationId: ctx.organization.id },
    });
    return NextResponse.json({ deleted: true });
  }

  return NextResponse.json({ error: "Specify memberId or invitationId" }, { status: 400 });
}
