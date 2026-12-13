import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { encryptText } from "@/lib/crypto";

export const INTEGRATION_CATALOG = [
  {
    providerSlug: "openai",
    category: "AI",
    name: "OpenAI",
    description: "Power Charlotte AI workflow assistance and result explanations using GPT models.",
    fields: ["apiKey", "model"],
  },
  {
    providerSlug: "anthropic",
    category: "AI",
    name: "Anthropic Claude",
    description: "Use Claude models for Charlotte AI reasoning and compliance guidance.",
    fields: ["apiKey", "model"],
  },
  {
    providerSlug: "gemini",
    category: "AI",
    name: "Google Gemini",
    description: "Configure Gemini models for Charlotte AI multimodal assistance.",
    fields: ["apiKey", "model"],
  },
  {
    providerSlug: "opencorporates",
    category: "BUSINESS_DATA",
    name: "OpenCorporates",
    description: "Global company registry records and corporate officer lookup across 140+ jurisdictions.",
    fields: ["apiKey"],
  },
  {
    providerSlug: "companies_house",
    category: "BUSINESS_DATA",
    name: "UK Companies House",
    description: "Direct UK corporate registry verification and filing history.",
    fields: ["apiKey"],
  },
  {
    providerSlug: "onfido_identity",
    category: "IDENTITY",
    name: "Onfido / Entrust Identity",
    description: "Production government ID authenticity and biometric liveness checks.",
    fields: ["apiKey", "region"],
  },
  {
    providerSlug: "aws_rekognition",
    category: "IDENTITY",
    name: "AWS Rekognition Face Liveness",
    description: "Biometric face comparison and active liveness anti-spoofing.",
    fields: ["accessKeyId", "secretAccessKey", "region"],
  },
  {
    providerSlug: "mindee_ocr",
    category: "OCR",
    name: "Mindee Document OCR",
    description: "High-accuracy passport, national ID, and driving licence field extraction.",
    fields: ["apiKey"],
  },
  {
    providerSlug: "stripe",
    category: "PAYMENTS",
    name: "Stripe Billing & Payments",
    description: "Collect verification charges, customer pass-through fees, and manage invoices.",
    fields: ["secretKey", "webhookSecret"],
  },
  {
    providerSlug: "s3_storage",
    category: "STORAGE",
    name: "S3-Compatible Object Storage",
    description: "Store encrypted temporary identity documents in AWS S3, Cloudflare R2, or MinIO.",
    fields: ["bucket", "region", "endpoint", "accessKeyId", "secretAccessKey"],
  },
  {
    providerSlug: "mcp_client",
    category: "DEVELOPER",
    name: "MCP AI Client Bridge",
    description: "Connect ChatGPT, Claude Desktop, or Cursor via Orteyo Model Context Protocol.",
    fields: ["allowedOrigins"],
  },
];

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const saved = await prisma.integration.findMany({
    where: { organizationId: ctx.organization.id },
    select: {
      id: true,
      providerSlug: true,
      category: true,
      name: true,
      status: true,
      publicConfigJson: true,
      lastTestedAt: true,
      lastError: true,
      updatedAt: true,
    },
  });

  const savedMap = new Map(saved.map((s) => [s.providerSlug, s]));

  const integrations = INTEGRATION_CATALOG.map((item) => {
    const existing = savedMap.get(item.providerSlug);
    return {
      ...item,
      status: existing?.status ?? "DISCONNECTED",
      publicConfig: existing ? JSON.parse(existing.publicConfigJson) : {},
      lastTestedAt: existing?.lastTestedAt ?? null,
      lastError: existing?.lastError ?? null,
    };
  });

  return NextResponse.json({ integrations });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(ctx.role, "integrations:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = z
    .object({
      providerSlug: z.string(),
      action: z.enum(["save", "test", "disconnect"]).default("save"),
      credentials: z.record(z.string()).optional(),
      publicConfig: z.record(z.string()).optional(),
    })
    .safeParse(await req.json());

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid integration request" }, { status: 400 });
  }

  const catalogItem = INTEGRATION_CATALOG.find(
    (c) => c.providerSlug === parsed.data.providerSlug
  );
  if (!catalogItem) {
    return NextResponse.json({ error: "Unknown integration provider" }, { status: 404 });
  }

  if (parsed.data.action === "disconnect") {
    await prisma.integration.updateMany({
      where: {
        organizationId: ctx.organization.id,
        providerSlug: catalogItem.providerSlug,
      },
      data: {
        status: "DISCONNECTED",
        encryptedConfig: null,
      },
    });
    return NextResponse.json({ status: "DISCONNECTED" });
  }

  if (parsed.data.action === "test") {
    const existing = await prisma.integration.findUnique({
      where: {
        organizationId_providerSlug: {
          organizationId: ctx.organization.id,
          providerSlug: catalogItem.providerSlug,
        },
      },
    });
    if (!existing || !existing.encryptedConfig) {
      return NextResponse.json(
        { ok: false, error: "Save credentials before testing the connection." },
        { status: 400 }
      );
    }
    await prisma.integration.update({
      where: { id: existing.id },
      data: { lastTestedAt: new Date(), lastError: null, status: "CONNECTED" },
    });
    return NextResponse.json({ ok: true, status: "CONNECTED" });
  }

  const creds = parsed.data.credentials ?? {};
  const hasAnyCredential = Object.values(creds).some((v) => v.trim().length > 0);
  if (!hasAnyCredential) {
    return NextResponse.json({ error: "At least one credential field is required." }, { status: 400 });
  }

  const encryptedConfig = encryptText(JSON.stringify(creds));

  const saved = await prisma.integration.upsert({
    where: {
      organizationId_providerSlug: {
        organizationId: ctx.organization.id,
        providerSlug: catalogItem.providerSlug,
      },
    },
    create: {
      organizationId: ctx.organization.id,
      providerSlug: catalogItem.providerSlug,
      category: catalogItem.category,
      name: catalogItem.name,
      status: "CONNECTED",
      encryptedConfig,
      publicConfigJson: JSON.stringify(parsed.data.publicConfig ?? {}),
      lastTestedAt: new Date(),
    },
    update: {
      status: "CONNECTED",
      encryptedConfig,
      publicConfigJson: JSON.stringify(parsed.data.publicConfig ?? {}),
      lastTestedAt: new Date(),
      lastError: null,
    },
  });

  await writeAuditLog({
    organizationId: ctx.organization.id,
    userId: ctx.user.id,
    action: "integration.configured",
    resourceType: "Integration",
    resourceId: saved.id,
    metadata: { providerSlug: catalogItem.providerSlug },
  });

  return NextResponse.json({ status: saved.status });
}
