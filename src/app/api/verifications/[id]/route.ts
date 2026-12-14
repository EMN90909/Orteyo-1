import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission } from "@/lib/auth";
import { createShortLivedDocumentToken } from "@/lib/storage/adapter";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to view verifications." }, { status: 409 });

  const { id } = await context.params;
  const verification = await prisma.verification.findFirst({
    where: { id, organizationId: ctx.organization.id, projectId: ctx.project.id },
    include: {
      individual: true,
      business: true,
      results: { orderBy: { createdAt: "asc" } },
      documents: { where: { deletedAt: null } },
    },
  });

  if (!verification) {
    return NextResponse.json({ error: "Verification not found" }, { status: 404 });
  }

  const canReadDocs = ctx.role ? hasPermission(ctx.role, "documents:read") : false;
  const documents = verification.documents.map((doc) => ({
    ...doc,
    signedDownloadUrl: canReadDocs
      ? `/api/documents/${doc.id}?token=${createShortLivedDocumentToken(doc.id, ctx.organization!.id, ctx.project!.id, 120)}`
      : null,
  }));

  return NextResponse.json({
    verification: {
      ...verification,
      documents,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to manage verifications." }, { status: 409 });
  if (!hasPermission(ctx.role, "verifications:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  await prisma.verification.deleteMany({
    where: { id, organizationId: ctx.organization.id, projectId: ctx.project.id },
  });

  return NextResponse.json({ deleted: true });
}
