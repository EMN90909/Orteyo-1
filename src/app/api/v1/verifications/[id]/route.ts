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
  const verification = await prisma.verification.findFirst({
    where: {
      organizationId: auth.organizationId,
      projectId: auth.projectId,
      environment: auth.environment,
      OR: [{ id }, { reference: id }],
    },
    include: {
      individual: true,
      business: true,
      results: true,
    },
  });

  if (!verification) {
    return apiError("not_found", "Verification not found.", 404, auth.requestId);
  }

  return apiSuccess(verification, auth.requestId);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { auth, errorResponse } = await authenticateApiRequest(req, "verifications:write");
  if (errorResponse || !auth) return errorResponse!;

  const { id } = await context.params;
  const deleted = await prisma.verification.deleteMany({
    where: {
      organizationId: auth.organizationId,
      projectId: auth.projectId,
      environment: auth.environment,
      OR: [{ id }, { reference: id }],
    },
  });

  if (deleted.count === 0) {
    return apiError("not_found", "Verification not found.", 404, auth.requestId);
  }

  return apiSuccess({ deleted: true, id }, auth.requestId);
}
