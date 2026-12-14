import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { randomToken, sha256Hex } from "@/lib/crypto";
import { sendAuthEmail } from "@/lib/services/email";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const parsed = z.object({ token: z.string().min(8).optional() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (parsed.data.token) {
    const tokenHash = sha256Hex(parsed.data.token);
    const record = await prisma.authToken.findUnique({ where: { tokenHash } });
    if (!record || record.type !== "EMAIL_VERIFICATION" || record.usedAt || record.expiresAt < new Date()) {
      return NextResponse.json({ error: "Invalid or expired verification token." }, { status: 400 });
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      }),
      prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);
    return NextResponse.json({ verified: true });
  }

  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rawToken = randomToken(24);
  await prisma.authToken.updateMany({
    where: { userId: ctx.user.id, type: "EMAIL_VERIFICATION", usedAt: null },
    data: { usedAt: new Date() },
  });
  await prisma.authToken.create({
    data: {
      userId: ctx.user.id,
      type: "EMAIL_VERIFICATION",
      tokenHash: sha256Hex(rawToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  let deliveryStatus: "SENT" | "NOT_CONFIGURED" | "FAILED" = "NOT_CONFIGURED";
  try {
    await sendAuthEmail({
      to: ctx.user.email,
      name: ctx.user.name,
      kind: "EMAIL_VERIFICATION",
      token: rawToken,
      idempotencyKey: `email-verification/${ctx.user.id}/${rawToken}`,
    });
    deliveryStatus = "SENT";
  } catch (error) {
    deliveryStatus = process.env.EMAIL_PROVIDER ? "FAILED" : "NOT_CONFIGURED";
    console.error("Verification email was not delivered.", {
      status: deliveryStatus,
      reason: error instanceof Error ? error.message : "Unknown provider error",
    });
  }

  return NextResponse.json({
    sent: deliveryStatus === "SENT",
    deliveryStatus,
    message: deliveryStatus === "SENT"
      ? "Check your inbox for the verification link."
      : "The verification email was not delivered. Configure email delivery and try again.",
    devVerificationToken: process.env.NODE_ENV !== "production" ? rawToken : undefined,
  });
}
