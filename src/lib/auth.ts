import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { randomToken, sha256Hex } from "./crypto";

export const SESSION_COOKIE_NAME = "orteyo_session";
const SESSION_TTL_DAYS = 14;

export type OrgRole = "OWNER" | "ADMIN" | "DEVELOPER" | "ANALYST" | "VIEWER";

const ROLE_WEIGHT: Record<OrgRole, number> = {
  VIEWER: 1,
  ANALYST: 2,
  DEVELOPER: 3,
  ADMIN: 4,
  OWNER: 5,
};

export type Permission =
  | "org:read"
  | "org:write"
  | "team:manage"
  | "verifications:read"
  | "verifications:write"
  | "verifications:review"
  | "documents:read"
  | "flows:read"
  | "flows:write"
  | "flows:publish"
  | "api_keys:read"
  | "api_keys:write"
  | "webhooks:read"
  | "webhooks:write"
  | "billing:read"
  | "billing:write"
  | "integrations:read"
  | "integrations:write"
  | "ai:use";

const ROLE_PERMISSIONS: Record<OrgRole, Permission[]> = {
  VIEWER: ["org:read", "verifications:read", "flows:read", "billing:read"],
  ANALYST: [
    "org:read",
    "verifications:read",
    "verifications:review",
    "documents:read",
    "flows:read",
    "billing:read",
    "ai:use",
  ],
  DEVELOPER: [
    "org:read",
    "verifications:read",
    "verifications:write",
    "flows:read",
    "flows:write",
    "flows:publish",
    "api_keys:read",
    "api_keys:write",
    "webhooks:read",
    "webhooks:write",
    "integrations:read",
    "integrations:write",
    "ai:use",
  ],
  ADMIN: [
    "org:read",
    "org:write",
    "team:manage",
    "verifications:read",
    "verifications:write",
    "verifications:review",
    "documents:read",
    "flows:read",
    "flows:write",
    "flows:publish",
    "api_keys:read",
    "api_keys:write",
    "webhooks:read",
    "webhooks:write",
    "billing:read",
    "billing:write",
    "integrations:read",
    "integrations:write",
    "ai:use",
  ],
  OWNER: [
    "org:read",
    "org:write",
    "team:manage",
    "verifications:read",
    "verifications:write",
    "verifications:review",
    "documents:read",
    "flows:read",
    "flows:write",
    "flows:publish",
    "api_keys:read",
    "api_keys:write",
    "webhooks:read",
    "webhooks:write",
    "billing:read",
    "billing:write",
    "integrations:read",
    "integrations:write",
    "ai:use",
  ],
};

export function hasPermission(role: string, permission: Permission): boolean {
  const normalized = role as OrgRole;
  const perms = ROLE_PERMISSIONS[normalized];
  if (!perms) return false;
  return perms.includes(permission);
}

export function isRoleAtLeast(role: string, minRole: OrgRole): boolean {
  return (ROLE_WEIGHT[role as OrgRole] ?? 0) >= ROLE_WEIGHT[minRole];
}

export function resolveProjectRole(organizationRole: OrgRole | null, projectRole: string | null): OrgRole | null {
  if (!organizationRole) return null;
  const validProjectRole = projectRole && ROLE_WEIGHT[projectRole as OrgRole] ? projectRole as OrgRole : null;
  if (!validProjectRole) return organizationRole;
  return ROLE_WEIGHT[organizationRole] <= ROLE_WEIGHT[validProjectRole]
    ? organizationRole
    : validProjectRole;
}

export async function createSession(params: {
  userId: string;
  activeOrgId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const rawToken = randomToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  let activeOrgId = params.activeOrgId ?? null;
  if (!activeOrgId) {
    const firstMembership = await prisma.organizationMember.findFirst({
      where: { userId: params.userId },
      orderBy: { createdAt: "asc" },
    });
    activeOrgId = firstMembership?.organizationId ?? null;
  }

  await prisma.session.create({
    data: {
      userId: params.userId,
      tokenHash,
      activeOrgId,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { rawToken, expiresAt, activeOrgId };
}

export interface SessionContext {
  sessionId: string;
  user: {
    id: string;
    email: string;
    name: string;
    emailVerifiedAt: Date | null;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
    country: string;
    retentionDays: number;
    cacheTtlHours: number;
    defaultEnvironment: string;
  } | null;
  /** Organization role; use for organization-wide administration only. */
  organizationRole: OrgRole | null;
  /** Effective active-project role, capped by the organization role. */
  role: OrgRole | null;
  project: { id: string; organizationId: string; name: string; slug: string } | null;
  memberships: Array<{
    organizationId: string;
    organizationName: string;
    organizationSlug: string;
    role: OrgRole;
  }>;
}

export async function getSessionContext(): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          memberships: {
            include: {
              organization: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date() || session.user.deletedAt) {
    return null;
  }

  const memberships = session.user.memberships.map((m) => ({
    organizationId: m.organizationId,
    organizationName: m.organization.name,
    organizationSlug: m.organization.slug,
    role: m.role as OrgRole,
  }));

  const project = session.activeProjectId
    ? await prisma.project.findFirst({
        where: {
          id: session.activeProjectId,
          organizationId: { in: memberships.map((m) => m.organizationId) },
          status: "ACTIVE",
          OR: [
            { members: { some: { userId: session.user.id } } },
            { organization: { members: { some: { userId: session.user.id, role: { in: ["OWNER", "ADMIN"] } } } } },
          ],
        },
        select: {
          id: true,
          organizationId: true,
          name: true,
          slug: true,
          members: { where: { userId: session.user.id }, select: { role: true }, take: 1 },
        },
      })
    : null;

  let activeMembership = session.user.memberships.find(
    (m) => m.organizationId === session.activeOrgId
  );

  if (!activeMembership && session.user.memberships.length > 0) {
    activeMembership = session.user.memberships[0];
    await prisma.session.update({
      where: { id: session.id },
      data: { activeOrgId: activeMembership.organizationId },
    });
  }

  const organizationRole = activeMembership ? (activeMembership.role as OrgRole) : null;
  const effectiveRole = resolveProjectRole(organizationRole, project?.members[0]?.role ?? null);

  return {
    sessionId: session.id,
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      emailVerifiedAt: session.user.emailVerifiedAt,
    },
    organization: activeMembership
      ? {
          id: activeMembership.organization.id,
          name: activeMembership.organization.name,
          slug: activeMembership.organization.slug,
          country: activeMembership.organization.country,
          retentionDays: activeMembership.organization.retentionDays,
          cacheTtlHours: activeMembership.organization.cacheTtlHours,
          defaultEnvironment: activeMembership.organization.defaultEnvironment,
        }
      : null,
    organizationRole,
    role: effectiveRole,
    project: project && activeMembership?.organizationId === project.organizationId
      ? { id: project.id, organizationId: project.organizationId, name: project.name, slug: project.slug }
      : null,
    memberships,
  };
}

export async function destroySession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = sha256Hex(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function writeAuditLog(params: {
  organizationId: string;
  userId?: string | null;
  actorType?: "USER" | "API_KEY" | "SYSTEM" | "MCP" | "AI";
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  await prisma.auditLog.create({
    data: {
      organizationId: params.organizationId,
      userId: params.userId ?? null,
      actorType: params.actorType ?? "USER",
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId ?? null,
      metadataJson: JSON.stringify(params.metadata ?? {}),
      ipAddress: params.ipAddress ?? null,
    },
  });
}
