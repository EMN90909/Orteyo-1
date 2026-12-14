import { NextRequest, NextResponse } from "next/server";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import {
  readEncryptedDocument,
  verifyShortLivedDocumentToken,
} from "@/lib/storage/adapter";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const token = req.nextUrl.searchParams.get("token");

  let organizationId: string | undefined;
  let projectId: string | undefined;
  let userId: string | null = null;

  if (token) {
    const verified = verifyShortLivedDocumentToken(token);
    if (!verified.valid || verified.documentId !== id) {
      return NextResponse.json({ error: "Invalid or expired document token." }, { status: 403 });
    }
    organizationId = verified.organizationId;
    projectId = verified.projectId;
  } else {
    const ctx = await getSessionContext();
    if (!ctx || !ctx.organization || !ctx.role || !ctx.project || ctx.project.organizationId !== ctx.organization.id || !hasPermission(ctx.role, "documents:read")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    organizationId = ctx.organization.id;
    projectId = ctx.project.id;
    userId = ctx.user.id;
  }

  if (!organizationId || !projectId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { doc, plaintext } = await readEncryptedDocument(id, organizationId, projectId);
    await writeAuditLog({
      organizationId,
      userId,
      action: "document.accessed",
      resourceType: "VerificationDocument",
      resourceId: doc.id,
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return new NextResponse(new Uint8Array(plaintext), {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `inline; filename="${doc.fileName}"`,
        "Cache-Control": "no-store, private",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Document unavailable" },
      { status: 404 }
    );
  }
}
