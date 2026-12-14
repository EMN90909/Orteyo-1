import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, authenticateApiRequest } from "@/lib/api-auth";
import { encryptText, randomToken, sha256Hex } from "@/lib/crypto";

export async function POST(req: NextRequest) {
  const { auth, errorResponse } = await authenticateApiRequest(req, "webhooks:write");
  if (errorResponse || !auth) return errorResponse!;

  const parsed = z
    .object({
      url: z.string().url(),
      description: z.string().max(200).optional(),
      events: z.array(z.string()).min(1),
    })
    .safeParse(await req.json().catch(() => null));

  if (!parsed.success) {
    return apiError("validation_error", "Invalid webhook payload", 400, auth.requestId);
  }

  const signingSecret = `whsec_${randomToken(24)}`;
  const webhook = await prisma.webhook.create({
    data: {
      organizationId: auth.organizationId,
      projectId: auth.projectId,
      url: parsed.data.url,
      description: parsed.data.description ?? "",
      secretHash: sha256Hex(signingSecret),
      signingSecret: encryptText(signingSecret),
      eventsJson: JSON.stringify(parsed.data.events),
    },
    select: {
      id: true,
      url: true,
      eventsJson: true,
      isActive: true,
      createdAt: true,
    },
  });

  return apiSuccess({ ...webhook, signing_secret: signingSecret }, auth.requestId, 201);
}
