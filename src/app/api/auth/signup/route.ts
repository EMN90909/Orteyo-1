import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, randomToken, sha256Hex } from "@/lib/crypto";
import { createSession, writeAuditLog } from "@/lib/auth";
import { sendAuthEmail } from "@/lib/services/email";

const signupSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  organizationName: z.string().min(2).max(80).optional(),
  country: z.string().min(2).max(4).default("KE"),
});

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid signup input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const organizationName = parsed.data.organizationName?.trim() || `${parsed.data.name.trim()}'s Personal Organization`;
    const baseSlug = slugify(organizationName) || "org";
    const uniqueSlug = `${baseSlug}-${randomToken(3)}`;

    const user = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        passwordHash: hashPassword(parsed.data.password),
      },
    });

    const org = await prisma.organization.create({
      data: {
        name: organizationName,
        slug: uniqueSlug,
        country: parsed.data.country.toUpperCase(),
        members: {
          create: {
            userId: user.id,
            role: "OWNER",
          },
        },
        pricingConfig: {
          create: {
            currency: "USD",
            billingModel: "ABSORB",
          },
        },
      },
    });

    // Generate email verification token
    const rawVerifyToken = randomToken(24);
    await prisma.authToken.create({
      data: {
        userId: user.id,
        type: "EMAIL_VERIFICATION",
        tokenHash: sha256Hex(rawVerifyToken),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    let verificationEmailStatus: "SENT" | "NOT_CONFIGURED" | "FAILED" = "NOT_CONFIGURED";
    try {
      await sendAuthEmail({
        to: user.email,
        name: user.name,
        kind: "EMAIL_VERIFICATION",
        token: rawVerifyToken,
        idempotencyKey: `email-verification/${user.id}/${rawVerifyToken}`,
      });
      verificationEmailStatus = "SENT";
    } catch (error) {
      verificationEmailStatus = process.env.EMAIL_PROVIDER ? "FAILED" : "NOT_CONFIGURED";
      console.error("Signup verification email was not delivered.", {
        status: verificationEmailStatus,
        reason: error instanceof Error ? error.message : "Unknown provider error",
      });
    }

    await createSession({
      userId: user.id,
      activeOrgId: org.id,
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    await writeAuditLog({
      organizationId: org.id,
      userId: user.id,
      action: "organization.created",
      resourceType: "Organization",
      resourceId: org.id,
    });

    return NextResponse.json(
      {
        user: { id: user.id, name: user.name, email: user.email, emailVerified: false },
        organization: { id: org.id, name: org.name, slug: org.slug },
        verificationEmail: {
          status: verificationEmailStatus,
          message: verificationEmailStatus === "SENT"
            ? "Check your inbox to verify your email."
            : "Your account was created, but the verification email was not delivered. Configure email delivery and request a new verification email.",
        },
        devVerificationToken: process.env.NODE_ENV !== "production" ? rawVerifyToken : undefined,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Signup error:", err);
    return NextResponse.json({ error: "Failed to create account." }, { status: 500 });
  }
}
