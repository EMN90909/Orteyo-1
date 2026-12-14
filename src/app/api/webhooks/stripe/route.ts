import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

function verifyStripeSignature(payload: string, header: string, secret: string): boolean {
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    })
  );
  const timestamp = parts.t;
  const v1 = parts.v1;
  if (!timestamp || !v1) return false;
  const signedPayload = `${timestamp}.${payload}`;
  const expected = crypto.createHmac("sha256", secret).update(signedPayload).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(v1, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET is not configured." },
      { status: 503 }
    );
  }

  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const rawBody = await req.text();
  if (!verifyStripeSignature(rawBody, sig, secret)) {
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as {
    type: string;
    data?: { object?: { id?: string; metadata?: { invoiceId?: string; transactionId?: string } } };
  };

  if (event.type === "invoice.paid" && event.data?.object?.metadata?.invoiceId) {
    await prisma.invoice.updateMany({
      where: { id: event.data.object.metadata.invoiceId },
      data: { status: "PAID", paidAt: new Date() },
    });
  }

  if (event.type === "payment_intent.succeeded" && event.data?.object?.metadata?.transactionId) {
    await prisma.transaction.updateMany({
      where: { id: event.data.object.metadata.transactionId },
      data: { status: "COMPLETED", providerRef: event.data.object.id ?? undefined },
    });
  }

  return NextResponse.json({ received: true });
}
