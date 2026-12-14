import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  apiError,
  apiSuccess,
  authenticateApiRequest,
  checkIdempotency,
  saveIdempotency,
} from "@/lib/api-auth";
import { executeBusinessVerification } from "@/lib/services/verifications";

const schema = z.object({
  external_ref: z.string().max(120).optional(),
  flow_id: z.string().optional(),
  company_name: z.string().min(2).max(160),
  registration_number: z.string().min(2).max(80),
  country: z.string().min(2).max(4),
  address: z.string().max(300).optional(),
  website: z.string().max(200).optional(),
  business_type: z.string().max(100).optional(),
  bypass_cache: z.boolean().optional(),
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
      "Invalid business verification payload.",
      400,
      auth.requestId,
      parsed.error.flatten()
    );
  }

  const { verification, servedFromCache, costSavedCents } = await executeBusinessVerification({
    organizationId: auth.organizationId,
    projectId: auth.projectId,
    environment: auth.environment,
    flowId: parsed.data.flow_id,
    externalRef: parsed.data.external_ref,
    companyName: parsed.data.company_name,
    registrationNumber: parsed.data.registration_number,
    country: parsed.data.country,
    address: parsed.data.address,
    website: parsed.data.website,
    businessType: parsed.data.business_type,
    bypassCache: parsed.data.bypass_cache,
  });

  const data = {
    id: verification.id,
    reference: verification.reference,
    environment: auth.environment,
    sandbox: auth.environment === "DEVELOPMENT",
    type: verification.type,
    status: verification.status,
    served_from_cache: servedFromCache,
    cost_saved_cents: costSavedCents,
    business: verification.business,
    results: verification.results.map((r) => ({
      category: r.category,
      status: r.status,
      provider: r.provider,
      extracted_data: r.extractedDataJson ? JSON.parse(r.extractedDataJson) : null,
      summary: r.summary,
    })),
    created_at: verification.createdAt,
  };

  await saveIdempotency(auth.organizationId, auth.projectId, idempotencyKey, "POST", req.nextUrl.pathname, 201, {
    data,
    request_id: auth.requestId,
    api_version: "2026-12-01",
  });

  return apiSuccess(data, auth.requestId, 201);
}
