import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, writeAuditLog } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    activeOrganization: ctx.organization,
    role: ctx.organizationRole,
    memberships: ctx.memberships,
  });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  // Switch active organization
  if (body.action === "switch" && typeof body.organizationId === "string") {
    const member = ctx.memberships.find((m) => m.organizationId === body.organizationId);
    if (!member) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await prisma.session.update({
      where: { id: ctx.sessionId },
      data: { activeOrgId: member.organizationId },
    });
    return NextResponse.json({ activeOrgId: member.organizationId });
  }

  // Create new organization
  const parsed = z
    .object({
      name: z.string().min(2).max(80),
      country: z.string().min(2).max(4).default("KE"),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid organization details" }, { status: 400 });
  }

  const baseSlug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);

  const org = await prisma.organization.create({
    data: {
      name: parsed.data.name.trim(),
      slug: `${baseSlug || "org"}-${randomToken(3)}`,
      country: parsed.data.country.toUpperCase(),
      members: {
        create: { userId: ctx.user.id, role: "OWNER" },
      },
      pricingConfig: {
        create: { currency: "USD", billingModel: "ABSORB" },
      },
    },
  });

  await prisma.session.update({
    where: { id: ctx.sessionId },
    data: { activeOrgId: org.id },
  });

  await writeAuditLog({
    organizationId: org.id,
    userId: ctx.user.id,
    action: "organization.created",
    resourceType: "Organization",
    resourceId: org.id,
  });

  return NextResponse.json({ organization: org }, { status: 201 });
}
