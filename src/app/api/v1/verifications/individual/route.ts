import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  apiError,
  apiSuccess,
  authenticateApiRequest,
  checkIdempotency,
  saveIdempotency,
} from "@/lib/api-auth";
import { executeIndividualVerification } from "@/lib/services/verifications";

const schema = z.object({
  external_ref: z.string().max(120).optional(),
  flow_id: z.string().optional(),
  full_name: z.string().min(2).max(120),
  email: z.string().email().optional(),
  phone: z.string().max(40).optional(),
  date_of_birth: z.string().optional(),
  nationality: z.string().max(4).optional(),
  document_type: z.enum(["PASSPORT", "NATIONAL_ID", "DRIVING_LICENCE", "OTHER"]),
  document_number: z.string().max(80).optional(),
  expiry_date: z.string().optional(),
  selfie_capture_method: z.enum(["LIVE_CAMERA", "STATIC_UPLOAD", "NONE"]).optional(),
  liveness_challenge_passed: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const { auth, errorResponse } = await authenticateApiRequest(req, "verifications:write");
  if (errorResponse || !auth) return errorResponse!;

  const idempotencyKey = req.headers.get("idempotency-key");
  const cached = await checkIdempotency(auth.projectId, idempotencyKey, req.nextUrl.pathname);
  if (cached) {
    return NextResponse.json(cached.body, { status: cached.statusCode });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "validation_error",
      "Invalid individual verification payload.",
      400,
      auth.requestId,
      parsed.error.flatten()
    );
  }

  const verification = await executeIndividualVerification({
    organizationId: auth.organizationId,
    projectId: auth.projectId,
    environment: auth.environment,
    flowId: parsed.data.flow_id,
    externalRef: parsed.data.external_ref,
    fullName: parsed.data.full_name,
    email: parsed.data.email,
    phone: parsed.data.phone,
    dateOfBirth: parsed.data.date_of_birth,
    nationality: parsed.data.nationality,
    documentType: parsed.data.document_type,
    documentNumber: parsed.data.document_number,
    expiryDate: parsed.data.expiry_date,
    selfieCaptureMethod: parsed.data.selfie_capture_method ?? "NONE",
    livenessChallengePassed: parsed.data.liveness_challenge_passed,
  });

  const payload = {
    data: {
      id: verification.id,
      reference: verification.reference,
      environment: auth.environment,
      sandbox: auth.environment === "DEVELOPMENT",
      type: verification.type,
      status: verification.status,
      provider_mode: verification.providerMode,
      risk_score: verification.riskScore,
      risk_indicators: JSON.parse(verification.riskIndicatorsJson),
      individual_id: verification.individualId,
      results: verification.results.map((r) => ({
        category: r.category,
        status: r.status,
        provider: r.provider,
        confidence: r.confidence,
        summary: r.summary,
      })),
      created_at: verification.createdAt,
    },
    request_id: auth.requestId,
    api_version: "2026-12-01",
  };

  await saveIdempotency(auth.organizationId, auth.projectId, idempotencyKey, "POST", req.nextUrl.pathname, 201, payload);
  return apiSuccess(payload.data, auth.requestId, 201);
}
