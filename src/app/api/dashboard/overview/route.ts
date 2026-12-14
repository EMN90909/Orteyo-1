import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { DEFAULT_BUSINESS_LOOKUP_COST_CENTS } from "@/lib/services/verification-cache";

export async function GET(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to view its overview." }, { status: 409 });

  const range = req.nextUrl.searchParams.get("range") || "30d";
  let since: Date | undefined;
  if (range === "7d") since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  else if (range === "30d") since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  else if (range === "90d") since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const where = {
    organizationId: ctx.organization.id,
    projectId: ctx.project.id,
    ...(since ? { createdAt: { gte: since } } : {}),
  };

  const [verifications, apiCallCount] = await Promise.all([
    prisma.verification.findMany({
      where,
      include: {
        individual: { select: { fullName: true, documentType: true } },
        business: { select: { companyName: true, country: true, registrationNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.usageRecord.count({
      where: {
        organizationId: ctx.organization.id,
        projectId: ctx.project.id,
        metricType: "API_CALL",
        ...(since ? { createdAt: { gte: since } } : {}),
      },
    }),
  ]);

  const totalVerifications = verifications.length;
  const successfulVerifications = verifications.filter((v) => v.status === "VERIFIED").length;
  const failedVerifications = verifications.filter((v) => v.status === "REJECTED").length;
  const pendingVerifications = verifications.filter(
    (v) => v.status === "PENDING" || v.status === "PROCESSING" || v.status === "NEEDS_REVIEW"
  ).length;
  const needsReviewCount = verifications.filter((v) => v.status === "NEEDS_REVIEW").length;

  const successRate =
    totalVerifications > 0 ? Math.round((successfulVerifications / totalVerifications) * 1000) / 10 : 0;
  const rejectionRate =
    totalVerifications > 0 ? Math.round((failedVerifications / totalVerifications) * 1000) / 10 : 0;

  const totalCostCents = verifications.reduce((acc, v) => acc + v.costCents, 0);
  const totalChargedCents = verifications.reduce((acc, v) => acc + v.chargedCents, 0);

  const cachedVerifications = verifications.filter((v) => v.servedFromCache).length;
  const estimatedSavingsCents = cachedVerifications * DEFAULT_BUSINESS_LOOKUP_COST_CENTS;
  const businessCount = verifications.filter((v) => v.type === "BUSINESS").length;
  const individualCount = verifications.filter((v) => v.type === "INDIVIDUAL").length;
  const cacheHitRate =
    businessCount > 0 ? Math.round((cachedVerifications / businessCount) * 1000) / 10 : 0;

  const withTiming = verifications.filter((v) => typeof v.processingTimeMs === "number");
  const avgProcessingTimeMs =
    withTiming.length > 0
      ? Math.round(withTiming.reduce((acc, v) => acc + (v.processingTimeMs ?? 0), 0) / withTiming.length)
      : 0;

  // Group by YYYY-MM-DD for charts
  const dailyMap = new Map<
    string,
    { date: string; individual: number; business: number; verified: number; rejected: number }
  >();

  for (const v of verifications) {
    const day = v.createdAt.toISOString().slice(0, 10);
    const entry = dailyMap.get(day) ?? {
      date: day,
      individual: 0,
      business: 0,
      verified: 0,
      rejected: 0,
    };
    if (v.type === "INDIVIDUAL") entry.individual += 1;
    if (v.type === "BUSINESS") entry.business += 1;
    if (v.status === "VERIFIED") entry.verified += 1;
    if (v.status === "REJECTED") entry.rejected += 1;
    dailyMap.set(day, entry);
  }

  const volumeSeries = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  const providerCounts = new Map<string, number>();
  for (const v of verifications) {
    const p = v.providerName || "unassigned";
    providerCounts.set(p, (providerCounts.get(p) ?? 0) + 1);
  }

  return NextResponse.json({
    metrics: {
      totalVerifications,
      successfulVerifications,
      failedVerifications,
      pendingVerifications,
      needsReviewCount,
      successRate,
      rejectionRate,
      totalCostCents,
      totalChargedCents,
      estimatedSavingsCents,
      cachedVerifications,
      cacheHitRate,
      avgProcessingTimeMs,
      individualCount,
      businessCount,
      apiCallCount,
    },
    volumeSeries,
    providerBreakdown: Array.from(providerCounts.entries()).map(([provider, count]) => ({
      provider,
      count,
    })),
    recentVerifications: verifications.slice(0, 10),
  });
}
