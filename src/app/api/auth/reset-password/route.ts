import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, randomToken, sha256Hex } from "@/lib/crypto";
import { sendAuthEmail } from "@/lib/services/email";

const requestSchema = z.object({
  email: z.string().email(),
});

const confirmSchema = z.object({
  token: z.string().min(8),
  newPassword: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid reset request." }, { status: 400 });
  }

  if ("token" in body) {
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reset request." }, { status: 400 });
    }
    const tokenHash = sha256Hex(parsed.data.token);
    const record = await prisma.authToken.findUnique({ where: { tokenHash } });
    if (!record || record.type !== "PASSWORD_RESET" || record.usedAt || record.expiresAt < new Date()) {
      return NextResponse.json({ error: "Invalid or expired reset token." }, { status: 400 });
    }
    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.authToken.updateMany({
        where: { id: record.id, userId: record.userId, type: "PASSWORD_RESET", usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) return false;
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash: hashPassword(parsed.data.newPassword) },
      });
      await tx.session.deleteMany({ where: { userId: record.userId } });
      return true;
    });
    if (!updated) return NextResponse.json({ error: "Invalid or expired reset token." }, { status: 400 });
    return NextResponse.json({ reset: true });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email required." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase().trim() },
  });

  if (!user) {
    return NextResponse.json({
      accepted: true,
      message: "If the account exists and email delivery is configured, reset instructions will be sent.",
    });
  }

  const rawToken = randomToken(24);
  await prisma.authToken.updateMany({
    where: { userId: user.id, type: "PASSWORD_RESET", usedAt: null },
    data: { usedAt: new Date() },
  });
  const token = await prisma.authToken.create({
    data: {
      userId: user.id,
      type: "PASSWORD_RESET",
      tokenHash: sha256Hex(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  try {
    await sendAuthEmail({
      to: user.email,
      name: user.name,
      kind: "PASSWORD_RESET",
      token: rawToken,
      idempotencyKey: `password-reset/${user.id}/${token.id}`,
    });
  } catch (error) {
    // Keep the response indistinguishable from an unknown address; log no recipient or token.
    console.error("Password reset email was not delivered.", {
      reason: error instanceof Error ? error.message : "Unknown provider error",
    });
  }

  return NextResponse.json({
    accepted: true,
    message: "If the account exists and email delivery is configured, reset instructions will be sent.",
    devResetToken: process.env.NODE_ENV !== "production" ? rawToken : undefined,
  });
}
