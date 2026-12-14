import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, isRoleAtLeast, writeAuditLog } from "@/lib/auth";

type Context = { params: Promise<{ id: string }> };

async function accessibleProject(id: string, userId: string, organizationIds: string[]) {
  return prisma.project.findFirst({
    where: { id, organizationId: { in: organizationIds }, OR: [
      { members: { some: { userId } } },
      { organization: { members: { some: { userId, role: { in: ["OWNER", "ADMIN"] } } } } },
    ] },
    include: { members: { where: { userId }, select: { role: true }, take: 1 } },
  });
}

async function canManageProject(project: { id: string; organizationId: string; members: Array<{ role: string }> }, userId: string) {
  const [organizationMember, projectMember] = await Promise.all([
    prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: project.organizationId, userId } } }),
    Promise.resolve(project.members[0] ?? null),
  ]);
  return (organizationMember && isRoleAtLeast(organizationMember.role, "ADMIN"))
    || (projectMember && isRoleAtLeast(projectMember.role, "ADMIN"));
}

export async function PATCH(req: NextRequest, context: Context) {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const project = await accessibleProject(id, ctx.user.id, ctx.memberships.map((m) => m.organizationId));
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  if (!await canManageProject(project, ctx.user.id)) return NextResponse.json({ error: "Only project owners, project admins, and organization admins can rename projects." }, { status: 403 });
  const parsed = z.object({ name: z.string().trim().min(2).max(80), description: z.string().trim().max(300).optional() }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid project details." }, { status: 400 });
  const updated = await prisma.project.update({ where: { id }, data: parsed.data });
  await writeAuditLog({ organizationId: project.organizationId, userId: ctx.user.id, action: "project.updated", resourceType: "Project", resourceId: id });
  return NextResponse.json({ project: updated });
}

export async function DELETE(req: NextRequest, context: Context) {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const project = await accessibleProject(id, ctx.user.id, ctx.memberships.map((m) => m.organizationId));
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  if (!await canManageProject(project, ctx.user.id)) return NextResponse.json({ error: "Only project owners, project admins, and organization admins can archive projects." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  if (body.confirm !== project.name) return NextResponse.json({ error: "Type the project name to confirm archiving." }, { status: 400 });
  await prisma.project.update({ where: { id }, data: { status: "ARCHIVED" } });
  await writeAuditLog({ organizationId: project.organizationId, userId: ctx.user.id, action: "project.archived", resourceType: "Project", resourceId: id });
  return NextResponse.json({ archived: true });
}
