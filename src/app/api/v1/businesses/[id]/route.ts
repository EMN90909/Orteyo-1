import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, authenticateApiRequest } from "@/lib/api-auth";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { auth, errorResponse } = await authenticateApiRequest(req, "verifications:read");
  if (errorResponse || !auth) return errorResponse!;

  const { id } = await context.params;
  const business = await prisma.business.findFirst({
    where: { id, organizationId: auth.organizationId, projectId: auth.projectId },
    include: {
      verifications: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          reference: true,
          status: true,
          servedFromCache: true,
          createdAt: true,
        },
      },
    },
  });

  if (!business) {
    return apiError("not_found", "Business not found.", 404, auth.requestId);
  }
  return apiSuccess(business, auth.requestId);
}
