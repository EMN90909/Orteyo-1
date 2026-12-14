import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { encryptText, randomToken, sha256Hex } from "@/lib/crypto";
import { deliverSingleWebhook, dispatchWebhookEvent, WEBHOOK_EVENTS } from "@/lib/services/webhooks";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to manage webhooks." }, { status: 409 });
  if (!hasPermission(ctx.role, "webhooks:read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const webhooks = await prisma.webhook.findMany({
    where: { organizationId: ctx.organization.id, projectId: ctx.project.id },
    select: {
      id: true,
      url: true,
      description: true,
      eventsJson: true,
      isActive: true,
      createdAt: true,
      deliveries: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ webhooks, availableEvents: WEBHOOK_EVENTS });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to manage webhooks." }, { status: 409 });
  if (!hasPermission(ctx.role, "webhooks:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === "test" && typeof body.webhookId === "string") {
    const deliveries = await dispatchWebhookEvent(
      ctx.organization.id,
      "verification.completed",
      {
        test: true,
        webhook_id: body.webhookId,
        message: "Orteyo webhook test delivery",
      },
      ctx.project.id
    );
    return NextResponse.json({ dispatched: deliveries.length });
  }

  if (body.action === "replay" && typeof body.deliveryId === "string") {
    const delivery = await prisma.webhookDelivery.findFirst({
      where: { id: body.deliveryId, webhook: { organizationId: ctx.organization.id, projectId: ctx.project.id } },
    });
    if (!delivery) return NextResponse.json({ error: "Delivery not found" }, { status: 404 });
    const result = await deliverSingleWebhook(delivery.id);
    return NextResponse.json({ delivery: result });
  }

  if (body.action === "toggle" && typeof body.webhookId === "string") {
    const wh = await prisma.webhook.findFirst({
      where: { id: body.webhookId, organizationId: ctx.organization.id, projectId: ctx.project.id },
    });
    if (!wh) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const updated = await prisma.webhook.update({
      where: { id: wh.id },
      data: { isActive: !wh.isActive },
    });
    return NextResponse.json({ webhook: updated });
  }

  const parsed = z
    .object({
      url: z.string().url(),
      description: z.string().max(200).optional(),
      events: z.array(z.string()).min(1),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid webhook URL or events" }, { status: 400 });
  }

  const signingSecret = `whsec_${randomToken(24)}`;

  const webhook = await prisma.webhook.create({
    data: {
      organizationId: ctx.organization.id,
      projectId: ctx.project.id,
      url: parsed.data.url,
      description: parsed.data.description ?? "",
      secretHash: sha256Hex(signingSecret),
      signingSecret: encryptText(signingSecret),
      eventsJson: JSON.stringify(parsed.data.events),
    },
    select: {
      id: true,
      url: true,
      description: true,
      eventsJson: true,
      isActive: true,
      createdAt: true,
    },
  });

  await writeAuditLog({
    organizationId: ctx.organization.id,
    userId: ctx.user.id,
    action: "webhook.created",
    resourceType: "Webhook",
    resourceId: webhook.id,
  });

  return NextResponse.json({ webhook, signingSecret }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to manage webhooks." }, { status: 409 });
  if (!hasPermission(ctx.role, "webhooks:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  await prisma.webhook.deleteMany({
    where: { id, organizationId: ctx.organization.id, projectId: ctx.project.id },
  });
  return NextResponse.json({ deleted: true });
}
