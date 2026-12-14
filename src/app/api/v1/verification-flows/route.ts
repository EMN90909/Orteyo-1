import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, authenticateApiRequest } from "@/lib/api-auth";
import { randomToken } from "@/lib/crypto";

export async function GET(req: NextRequest) {
  const { auth, errorResponse } = await authenticateApiRequest(req, "flows:read");
  if (errorResponse || !auth) return errorResponse!;

  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get("limit") || 20)));
  const flows = await prisma.verificationFlow.findMany({
    where: { organizationId: auth.organizationId, projectId: auth.projectId },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
        include: { steps: { orderBy: { stepOrder: "asc" } } },
      },
    },
    take: limit,
    orderBy: { updatedAt: "desc" },
  });

  return apiSuccess({ items: flows, count: flows.length }, auth.requestId);
}

export async function POST(req: NextRequest) {
  const { auth, errorResponse } = await authenticateApiRequest(req, "flows:write");
  if (errorResponse || !auth) return errorResponse!;

  const parsed = z
    .object({
      name: z.string().min(2).max(80),
      description: z.string().max(300).optional(),
      target_type: z.enum(["INDIVIDUAL", "BUSINESS", "HYBRID"]).default("INDIVIDUAL"),
    })
    .safeParse(await req.json().catch(() => null));

  if (!parsed.success) {
    return apiError("validation_error", "Invalid flow payload", 400, auth.requestId);
  }

  const flow = await prisma.verificationFlow.create({
    data: {
      organizationId: auth.organizationId,
      projectId: auth.projectId,
      name: parsed.data.name,
      slug: `flow-${randomToken(3)}`,
      description: parsed.data.description ?? "",
      targetType: parsed.data.target_type,
      versions: {
        create: {
          versionNumber: 1,
          status: "DRAFT",
        },
      },
    },
  });

  return apiSuccess(flow, auth.requestId, 201);
}
