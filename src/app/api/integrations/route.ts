import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { decryptText, encryptText } from "@/lib/crypto";
import { INTEGRATION_CATALOG } from "@/lib/integrations/catalog";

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

    let decrypted: Record<string, string> = {};
    try {
      decrypted = JSON.parse(decryptText(existing.encryptedConfig));
    } catch {
      await prisma.integration.update({
        where: { id: existing.id },
        data: { lastTestedAt: new Date(), lastError: "Failed to decrypt credentials", status: "ERROR" },
      });
      return NextResponse.json({ ok: false, error: "Stored credentials could not be decrypted." }, { status: 500 });
    }

    let testError: string | null = null;
    try {
      if (catalogItem.providerSlug === "openai" && decrypted.apiKey) {
        const ping = await fetch("https://api.openai.com/v1/models", {
          headers: { Authorization: `Bearer ${decrypted.apiKey}` },
          signal: AbortSignal.timeout(5000),
        });
        if (!ping.ok) testError = `OpenAI rejected key (HTTP ${ping.status})`;
      } else if (catalogItem.providerSlug === "stripe" && decrypted.secretKey) {
        const ping = await fetch("https://api.stripe.com/v1/balance", {
          headers: { Authorization: `Bearer ${decrypted.secretKey}` },
          signal: AbortSignal.timeout(5000),
        });
        if (!ping.ok) testError = `Stripe rejected secret key (HTTP ${ping.status})`;
      }
    } catch (err) {
      testError = err instanceof Error ? err.message : "Network error testing provider";
    }

    await prisma.integration.update({
      where: { id: existing.id },
      data: {
        lastTestedAt: new Date(),
        lastError: testError,
        status: testError ? "ERROR" : "CONNECTED",
      },
    });

    if (testError) {
      return NextResponse.json({ ok: false, status: "ERROR", error: testError }, { status: 400 });
    }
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
