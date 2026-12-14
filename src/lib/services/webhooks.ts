import { prisma } from "@/lib/prisma";
import { decryptText, generateReference, signHmacSha256 } from "@/lib/crypto";

export const WEBHOOK_EVENTS = [
  "verification.created",
  "verification.processing",
  "verification.completed",
  "verification.failed",
  "verification.needs_review",
  "individual.verified",
  "business.verified",
  "payment.completed",
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENTS)[number];

export async function deliverSingleWebhook(deliveryId: string) {
  const delivery = await prisma.webhookDelivery.findUnique({
    where: { id: deliveryId },
    include: { webhook: true },
  });

  if (!delivery || !delivery.webhook.isActive) return null;

  let signingSecret = "";
  try {
    signingSecret = decryptText(delivery.webhook.signingSecret);
  } catch {
    await prisma.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "FAILED",
        attempts: { increment: 1 },
        errorMessage: "Failed to decrypt webhook signing secret.",
      },
    });
    return null;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signedPayload = `${timestamp}.${delivery.payloadJson}`;
  const signature = signHmacSha256(signingSecret, signedPayload);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(delivery.webhook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Orteyo-Webhooks/1.0",
        "X-Orteyo-Event": delivery.eventType,
        "X-Orteyo-Delivery": delivery.eventId,
        "X-Orteyo-Signature": `t=${timestamp},v1=${signature}`,
      },
      body: delivery.payloadJson,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const text = (await res.text()).slice(0, 1000);
    const ok = res.ok;
    const attempts = delivery.attempts + 1;
    const nextRetryAt =
      !ok && attempts < 5
        ? new Date(Date.now() + Math.pow(2, attempts) * 30_000)
        : null;

    return prisma.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: ok ? "DELIVERED" : attempts < 5 ? "RETRYING" : "FAILED",
        attempts,
        httpStatus: res.status,
        responseBody: text,
        errorMessage: ok ? null : `HTTP ${res.status}`,
        deliveredAt: ok ? new Date() : null,
        nextRetryAt,
      },
    });
  } catch (err) {
    const attempts = delivery.attempts + 1;
    const nextRetryAt =
      attempts < 5 ? new Date(Date.now() + Math.pow(2, attempts) * 30_000) : null;

    return prisma.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: attempts < 5 ? "RETRYING" : "FAILED",
        attempts,
        errorMessage: err instanceof Error ? err.message : "Network delivery error",
        nextRetryAt,
      },
    });
  }
}

export async function dispatchWebhookEvent(
  organizationId: string,
  eventType: WebhookEventType,
  data: Record<string, unknown>,
  projectId?: string | null
) {
  const webhooks = await prisma.webhook.findMany({
    where: {
      organizationId,
      ...(projectId !== undefined ? { projectId } : {}),
      isActive: true,
    },
  });

  const matching = webhooks.filter((wh) => {
    try {
      const events = JSON.parse(wh.eventsJson) as string[];
      return events.includes(eventType) || events.includes("*");
    } catch {
      return false;
    }
  });

  if (matching.length === 0) return [];

  const eventId = generateReference("evt");
  const envelope = JSON.stringify({
    id: eventId,
    type: eventType,
    created_at: new Date().toISOString(),
    data,
  });

  const deliveries = [];
  for (const wh of matching) {
    const delivery = await prisma.webhookDelivery.create({
      data: {
        webhookId: wh.id,
        eventId,
        eventType,
        payloadJson: envelope,
        status: "PENDING",
      },
    });
    // Dispatch asynchronously without blocking API response
    void deliverSingleWebhook(delivery.id);
    deliveries.push(delivery);
  }

  return deliveries;
}
