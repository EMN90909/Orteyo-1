import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission } from "@/lib/auth";
import {
  executeBusinessVerification,
  executeIndividualVerification,
  reviewVerificationDecision,
} from "@/lib/services/verifications";

export async function GET(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to view verifications." }, { status: 409 });

  const type = req.nextUrl.searchParams.get("type");
  const status = req.nextUrl.searchParams.get("status");

  const verifications = await prisma.verification.findMany({
    where: {
      organizationId: ctx.organization.id,
      projectId: ctx.project.id,
      ...(type ? { type } : {}),
      ...(status ? { status } : {}),
    },
    include: {
      individual: true,
      business: true,
      results: true,
      documents: {
        where: { deletedAt: null },
        select: {
          id: true,
          kind: true,
          fileName: true,
          mimeType: true,
          sizeBytes: true,
          retentionExpiresAt: true,
          createdAt: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ verifications });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to run verifications." }, { status: 409 });
  if (!hasPermission(ctx.role, "verifications:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const fullName = String(formData.get("fullName") || "").trim();
    const documentType = String(formData.get("documentType") || "NATIONAL_ID") as
      | "PASSPORT"
      | "NATIONAL_ID"
      | "DRIVING_LICENCE"
      | "OTHER";

    if (!fullName) {
      return NextResponse.json({ error: "Full name is required." }, { status: 400 });
    }

    const docEntry = formData.get("documentFile");
    const selfieEntry = formData.get("selfieFile");

    let documentFile:
      | { fileName: string; mimeType: string; buffer: Buffer }
      | undefined;
    if (docEntry instanceof File && docEntry.size > 0) {
      documentFile = {
        fileName: docEntry.name,
        mimeType: docEntry.type || "application/octet-stream",
        buffer: Buffer.from(await docEntry.arrayBuffer()),
      };
    }

    let selfieFile:
      | { fileName: string; mimeType: string; buffer: Buffer }
      | undefined;
    if (selfieEntry instanceof File && selfieEntry.size > 0) {
      selfieFile = {
        fileName: selfieEntry.name,
        mimeType: selfieEntry.type || "image/jpeg",
        buffer: Buffer.from(await selfieEntry.arrayBuffer()),
      };
    }

    const selfieCaptureMethod = (String(formData.get("selfieCaptureMethod") || "NONE") as
      | "LIVE_CAMERA"
      | "STATIC_UPLOAD"
      | "NONE");

    const verification = await executeIndividualVerification({
      organizationId: ctx.organization.id,
      projectId: ctx.project.id,
      actorUserId: ctx.user.id,
      fullName,
      email: String(formData.get("email") || "") || undefined,
      phone: String(formData.get("phone") || "") || undefined,
      dateOfBirth: String(formData.get("dateOfBirth") || "") || undefined,
      nationality: String(formData.get("nationality") || "") || undefined,
      documentType,
      documentNumber: String(formData.get("documentNumber") || "") || undefined,
      expiryDate: String(formData.get("expiryDate") || "") || undefined,
      documentFile,
      selfieFile,
      selfieCaptureMethod,
      livenessChallengePassed: formData.get("livenessChallengePassed") === "true",
      simulateTampered: formData.get("simulateTampered") === "true",
      simulateMismatch: formData.get("simulateMismatch") === "true",
      simulateSpoof: formData.get("simulateSpoof") === "true",
    });

    return NextResponse.json({ verification }, { status: 201 });
  }

  const body = await req.json();

  if (body.type === "BUSINESS") {
    const parsed = z
      .object({
        companyName: z.string().min(2),
        registrationNumber: z.string().min(2),
        country: z.string().min(2).max(4),
        address: z.string().optional(),
        website: z.string().optional(),
        businessType: z.string().optional(),
        bypassCache: z.boolean().optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid business verification payload" }, { status: 400 });
    }

    const result = await executeBusinessVerification({
      organizationId: ctx.organization.id,
      projectId: ctx.project.id,
      actorUserId: ctx.user.id,
      ...parsed.data,
    });

    return NextResponse.json(result, { status: 201 });
  }

  const parsed = z
    .object({
      fullName: z.string().min(2),
      email: z.string().email().optional().or(z.literal("")),
      dateOfBirth: z.string().optional(),
      nationality: z.string().optional(),
      documentType: z.enum(["PASSPORT", "NATIONAL_ID", "DRIVING_LICENCE", "OTHER"]),
      documentNumber: z.string().optional(),
      expiryDate: z.string().optional(),
      selfieCaptureMethod: z.enum(["LIVE_CAMERA", "STATIC_UPLOAD", "NONE"]).optional(),
      livenessChallengePassed: z.boolean().optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid individual verification payload" }, { status: 400 });
  }

  const verification = await executeIndividualVerification({
    organizationId: ctx.organization.id,
    projectId: ctx.project.id,
    actorUserId: ctx.user.id,
    ...parsed.data,
    email: parsed.data.email || undefined,
  });

  return NextResponse.json({ verification }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to review verifications." }, { status: 409 });
  if (!hasPermission(ctx.role, "verifications:review")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = z
    .object({
      verificationId: z.string(),
      decision: z.enum(["VERIFIED", "REJECTED"]),
      note: z.string().max(500).default(""),
    })
    .safeParse(await req.json());

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review payload" }, { status: 400 });
  }

  const updated = await reviewVerificationDecision({
    verificationId: parsed.data.verificationId,
    organizationId: ctx.organization.id,
    projectId: ctx.project.id,
    reviewerUserId: ctx.user.id,
    decision: parsed.data.decision,
    note: parsed.data.note,
  });

  return NextResponse.json({ verification: updated });
}
