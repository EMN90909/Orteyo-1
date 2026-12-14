import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, isRoleAtLeast, writeAuditLog } from "@/lib/auth";
import { randomToken, sha256Hex } from "@/lib/crypto";

const slugify = (value: string) => value.toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 48) || "project";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const memberships = await prisma.organizationMember.findMany({
    where: { userId: ctx.user.id },
    select: { organizationId: true },
  });
  const projects = await prisma.project.findMany({
    where: {
      organizationId: { in: memberships.map((m) => m.organizationId) }, status: "ACTIVE",
      OR: [
        { members: { some: { userId: ctx.user.id } } },
        { organization: { members: { some: { userId: ctx.user.id, role: { in: ["OWNER", "ADMIN"] } } } } },
      ],
    },
    include: { organization: { select: { id: true, name: true } }, integrations: { select: { providerSlug: true, status: true } }, environments: { select: { name: true, publicId: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ projects, activeProject: ctx.project });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.organizationRole) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  if (body.action === "switch" && typeof body.projectId === "string") {
    const project = await prisma.project.findFirst({
      where: {
        id: body.projectId, organizationId: { in: ctx.memberships.map((m) => m.organizationId) }, status: "ACTIVE",
        OR: [
          { members: { some: { userId: ctx.user.id } } },
          { organization: { members: { some: { userId: ctx.user.id, role: { in: ["OWNER", "ADMIN"] } } } } },
        ],
      },
      select: { id: true, organizationId: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    await prisma.session.update({ where: { id: ctx.sessionId }, data: { activeOrgId: project.organizationId, activeProjectId: project.id } });
    return NextResponse.json({ projectId: project.id, organizationId: project.organizationId });
  }
  if (!isRoleAtLeast(ctx.organizationRole, "DEVELOPER")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(300).optional().default(""),
    organizationId: z.string().optional(),
    collaborators: z.array(z.string().email()).max(20).optional().default([]),
  }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a project name and valid collaborator emails." }, { status: 400 });

  const organizationId = parsed.data.organizationId ?? ctx.organization.id;
  const membership = await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId, userId: ctx.user.id } } });
  if (!membership || !isRoleAtLeast(membership.role, "DEVELOPER")) return NextResponse.json({ error: "You cannot create projects in this organization." }, { status: 403 });

  const baseSlug = slugify(parsed.data.name);
  const project = await prisma.project.create({
    data: {
      organizationId,
      name: parsed.data.name,
      slug: `${baseSlug}-${randomToken(2)}`,
      description: parsed.data.description || null,
      members: { create: { userId: ctx.user.id, role: "OWNER" } },
      environments: { create: { name: "development" } },
    },
  });

  // Add collaborators who already belong to this organization. Invitations are managed at org level.
  const collaborators = [...new Set(parsed.data.collaborators.map((email) => email.toLowerCase()))];
  let pendingInvites = 0;
  if (collaborators.length) {
    const users = await prisma.user.findMany({
      where: { email: { in: collaborators } },
      select: { id: true, email: true, memberships: { where: { organizationId }, select: { id: true } } },
    });
    const orgUsers = users.filter((user) => user.memberships.length);
    if (orgUsers.length) await prisma.projectMember.createMany({ data: orgUsers.map((user) => ({ projectId: project.id, userId: user.id, role: "DEVELOPER" })), skipDuplicates: true });
    const inviteEmails = collaborators.filter((email) => !orgUsers.some((user) => user.email === email));
    for (const email of inviteEmails) {
      const rawToken = randomToken(24);
      await prisma.invitation.create({ data: { organizationId, projectId: project.id, email, role: "DEVELOPER", tokenHash: sha256Hex(rawToken), invitedById: ctx.user.id, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } });
    }
    pendingInvites = inviteEmails.length;
  }

  await prisma.session.update({ where: { id: ctx.sessionId }, data: { activeOrgId: organizationId, activeProjectId: project.id } });
  await writeAuditLog({ organizationId, userId: ctx.user.id, action: "project.created", resourceType: "Project", resourceId: project.id });
  return NextResponse.json({ project, collaboratorCount: collaborators.length - pendingInvites, pendingInvites }, { status: 201 });
}
