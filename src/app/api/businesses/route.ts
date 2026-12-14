import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission } from "@/lib/auth";
import { invalidateBusinessCache } from "@/lib/services/verification-cache";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to view businesses." }, { status: 409 });

  const [businesses, cacheEntries] = await Promise.all([
    prisma.business.findMany({
      where: { organizationId: ctx.organization.id, projectId: ctx.project.id },
      include: {
        verifications: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            reference: true,
            status: true,
            servedFromCache: true,
            costCents: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.verificationCache.findMany({
      where: { invalidatedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: {
        id: true,
        companyIdentifier: true,
        companyName: true,
        country: true,
        provider: true,
        resultStatus: true,
        verifiedAt: true,
        expiresAt: true,
        hitCount: true,
        costSavedCents: true,
      },
    }),
  ]);

  return NextResponse.json({ businesses, cacheEntries });
}

export async function DELETE(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(ctx.role, "verifications:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cacheId = req.nextUrl.searchParams.get("cacheId");
  if (!cacheId) {
    return NextResponse.json({ error: "cacheId required" }, { status: 400 });
  }

  await invalidateBusinessCache(cacheId);
  return NextResponse.json({ invalidated: true });
}
