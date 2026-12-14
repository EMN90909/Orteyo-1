import { NextRequest, NextResponse } from "next/server";
import { prisma } from "./prisma";
import { generateReference, sha256Hex } from "./crypto";

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(key: string, limit = 120, windowMs = 60_000): {
  allowed: boolean;
  remaining: number;
  resetAt: number;
} {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    rateBuckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }
  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, resetAt: existing.resetAt };
}

export interface ApiAuthContext {
  organizationId: string;
  projectId: string;
  apiKeyId: string;
  environment: "DEVELOPMENT" | "PRODUCTION";
  scopes: string[];
  requestId: string;
}

export function apiError(
  code: string,
  message: string,
  status: number,
  requestId: string,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        details: details ?? null,
      },
      request_id: requestId,
      api_version: "2026-12-01",
    },
    {
      status,
      headers: {
        "X-Request-Id": requestId,
        "X-Orteyo-Version": "2026-12-01",
      },
    }
  );
}

export function apiSuccess(data: unknown, requestId: string, status = 200) {
  return NextResponse.json(
    {
      data,
      request_id: requestId,
      api_version: "2026-12-01",
    },
    {
      status,
      headers: {
        "X-Request-Id": requestId,
        "X-Orteyo-Version": "2026-12-01",
      },
    }
  );
}

export async function authenticateApiRequest(
  req: NextRequest,
  requiredScope?: string
): Promise<{ auth?: ApiAuthContext; errorResponse?: NextResponse }> {
  const requestId = generateReference("req");
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      errorResponse: apiError(
        "unauthorized",
        "Missing or malformed Authorization: Bearer <api_key> header.",
        401,
        requestId
      ),
    };
  }

  const rawKey = authHeader.slice("Bearer ".length).trim();
  if (!rawKey) {
    return {
      errorResponse: apiError("unauthorized", "Empty API key.", 401, requestId),
    };
  }

  const keyHash = sha256Hex(rawKey);
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
  });

  if (!apiKey || apiKey.revokedAt || (apiKey.expiresAt && apiKey.expiresAt < new Date())) {
    return {
      errorResponse: apiError("invalid_api_key", "API key is invalid, revoked, or expired.", 401, requestId),
    };
  }
  if (!apiKey.projectId) {
    return { errorResponse: apiError("project_required", "This API key is not associated with a project. Create a project-scoped key in the dashboard.", 403, requestId) };
  }

  const scopes = apiKey.scopes.split(",").map((s) => s.trim()).filter(Boolean);
  if (requiredScope && !scopes.includes(requiredScope) && !scopes.includes("*")) {
    return {
      errorResponse: apiError(
        "insufficient_scope",
        `API key lacks required scope '${requiredScope}'.`,
        403,
        requestId
      ),
    };
  }

  const rl = checkRateLimit(`apikey:${apiKey.id}`, 120, 60_000);
  if (!rl.allowed) {
    return {
      errorResponse: apiError(
        "rate_limit_exceeded",
        "API rate limit exceeded. Retry after window resets.",
        429,
        requestId,
        { reset_at: new Date(rl.resetAt).toISOString() }
      ),
    };
  }

  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  });

  await prisma.usageRecord.create({
    data: {
      organizationId: apiKey.organizationId,
      projectId: apiKey.projectId,
      environment: apiKey.environment,
      metricType: "API_CALL",
      quantity: 1,
      endpoint: req.nextUrl.pathname,
      requestId,
    },
  });

  return {
    auth: {
      organizationId: apiKey.organizationId,
      projectId: apiKey.projectId,
      apiKeyId: apiKey.id,
      environment: apiKey.environment as "DEVELOPMENT" | "PRODUCTION",
      scopes,
      requestId,
    },
  };
}

export async function checkIdempotency(
  projectId: string,
  idempotencyKey: string | null,
  path: string
) {
  if (!idempotencyKey) return null;
  const existing = await prisma.idempotencyRecord.findUnique({
    where: {
      projectId_key_path: {
        projectId,
        key: idempotencyKey,
        path,
      },
    },
  });
  if (!existing || existing.expiresAt < new Date()) return null;
  return {
    statusCode: existing.statusCode,
    body: JSON.parse(existing.responseJson),
  };
}

export async function saveIdempotency(
  organizationId: string,
  projectId: string,
  idempotencyKey: string | null,
  method: string,
  path: string,
  statusCode: number,
  body: unknown
) {
  if (!idempotencyKey) return;
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await prisma.idempotencyRecord.upsert({
    where: {
      projectId_key_path: {
        projectId,
        key: idempotencyKey,
        path,
      },
    },
    create: {
      organizationId,
      projectId,
      key: idempotencyKey,
      method,
      path,
      statusCode,
      responseJson: JSON.stringify(body),
      expiresAt,
    },
    update: {
      statusCode,
      responseJson: JSON.stringify(body),
      expiresAt,
    },
  });
}
