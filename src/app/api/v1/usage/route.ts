import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiSuccess, authenticateApiRequest } from "@/lib/api-auth";

export async function GET(req: NextRequest) {
  const { auth, errorResponse } = await authenticateApiRequest(req);
  if (errorResponse || !auth) return errorResponse!;

  const [verifications, apiCalls, cacheHits] = await Promise.all([
    prisma.verification.count({
      where: { organizationId: auth.organizationId, projectId: auth.projectId, environment: auth.environment },
    }),
    prisma.usageRecord.count({
      where: {
        organizationId: auth.organizationId,
        projectId: auth.projectId,
        environment: auth.environment,
        metricType: "API_CALL",
      },
    }),
    prisma.usageRecord.count({
      where: {
        organizationId: auth.organizationId,
        projectId: auth.projectId,
        environment: auth.environment,
        metricType: "CACHE_HIT",
      },
    }),
  ]);

  return apiSuccess(
    {
      environment: auth.environment,
      sandbox: auth.environment === "DEVELOPMENT",
      total_verifications: verifications,
      total_api_calls: apiCalls,
      business_cache_hits: cacheHits,
    },
    auth.requestId
  );
}
