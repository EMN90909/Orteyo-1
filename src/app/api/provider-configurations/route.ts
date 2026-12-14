import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { encryptText } from "@/lib/crypto";
import { getSessionContext, hasPermission } from "@/lib/auth";

const providers = ["openai", "anthropic", "gemini"] as const;

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx?.organization) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await prisma.integration.findMany({ where: { organizationId: ctx.organization.id, providerSlug: { in: [...providers] } }, select: { providerSlug: true, status: true, publicConfigJson: true, updatedAt: true } });
  const saved = new Map(rows.map((row) => [row.providerSlug, row]));
  return NextResponse.json({ providers: providers.map((provider) => ({ provider, status: saved.get(provider)?.status ?? (process.env[`${provider.toUpperCase()}_API_KEY`] ? "ENVIRONMENT" : "DISCONNECTED"), model: saved.get(provider) ? JSON.parse(saved.get(provider)!.publicConfigJson).model ?? "" : "" })) });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx?.organization || !ctx.organizationRole) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(ctx.organizationRole, "integrations:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({ provider: z.enum(providers), apiKey: z.string().min(8), model: z.string().max(100).optional() }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Provider and valid API key are required." }, { status: 400 });
  const { provider, apiKey, model } = parsed.data;
  try {
    let response: Response;
    if (provider === "openai") response = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(8000) });
    else if (provider === "anthropic") response = await fetch("https://api.anthropic.com/v1/models", { headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01" }, signal: AbortSignal.timeout(8000) });
    else response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return NextResponse.json({ error: `${provider} did not accept this API key (HTTP ${response.status}).` }, { status: 400 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not verify provider credentials." }, { status: 502 }); }
  await prisma.integration.upsert({
    where: { organizationId_providerSlug: { organizationId: ctx.organization.id, providerSlug: provider } },
    create: { organizationId: ctx.organization.id, providerSlug: provider, category: "AI", name: provider, status: "CONNECTED", encryptedConfig: encryptText(JSON.stringify({ apiKey, model: model ?? "" })), publicConfigJson: JSON.stringify({ model: model ?? "" }) },
    update: { status: "CONNECTED", encryptedConfig: encryptText(JSON.stringify({ apiKey, model: model ?? "" })), publicConfigJson: JSON.stringify({ model: model ?? "" }), lastTestedAt: new Date(), lastError: null },
  });
  return NextResponse.json({ status: "CONNECTED" });
}
