import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { decryptText, encryptText } from "@/lib/crypto";
import { INTEGRATION_CATALOG } from "@/lib/integrations/catalog";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.project) return NextResponse.json({ error: "Select a project to view integrations." }, { status: 409 });
  if (!ctx.role || !hasPermission(ctx.role, "integrations:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const saved = await prisma.projectIntegration.findMany({ where: { projectId: ctx.project.id }, select: { id: true, providerSlug: true, status: true, publicConfigJson: true, connectedAt: true, updatedAt: true } });
  const savedMap = new Map(saved.map((item) => [item.providerSlug, item]));
  return NextResponse.json({ integrations: INTEGRATION_CATALOG.map((item) => {
    const record = savedMap.get(item.providerSlug);
    return { ...item, status: record?.status ?? "DISCONNECTED", publicConfig: record ? JSON.parse(record.publicConfigJson) : {}, connectedAt: record?.connectedAt ?? null };
  }) });
}

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.role || !ctx.project) return NextResponse.json({ error: "Select a project to configure integrations." }, { status: 401 });
  if (!hasPermission(ctx.role, "integrations:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({
    providerSlug: z.string(),
    action: z.enum(["save", "test", "disconnect"]).default("save"),
    credentials: z.record(z.string()).optional(),
    publicConfig: z.record(z.string()).optional(),
  }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid integration request" }, { status: 400 });
  const connector = INTEGRATION_CATALOG.find((c) => c.providerSlug === parsed.data.providerSlug);
  if (!connector) return NextResponse.json({ error: "Unknown integration provider" }, { status: 404 });

  const where = { projectId_providerSlug: { projectId: ctx.project.id, providerSlug: connector.providerSlug } };
  if (parsed.data.action === "disconnect") {
    await prisma.projectIntegration.deleteMany({ where: { projectId: ctx.project.id, providerSlug: connector.providerSlug } });
    return NextResponse.json({ status: "DISCONNECTED" });
  }
  if (parsed.data.action === "save") {
    const credentials = parsed.data.credentials ?? {};
    const hasSecret = Object.values(credentials).some((value) => value.trim().length > 0);
    const previous = await prisma.projectIntegration.findUnique({ where });
    if (!hasSecret && !previous?.encryptedConfig) return NextResponse.json({ error: "Enter the required credential before saving." }, { status: 400 });
    const record = await prisma.projectIntegration.upsert({
      where,
      create: { projectId: ctx.project.id, providerSlug: connector.providerSlug, status: "PENDING", encryptedConfig: hasSecret ? encryptText(JSON.stringify(credentials)) : null, publicConfigJson: JSON.stringify(parsed.data.publicConfig ?? {}) },
      update: { status: "PENDING", ...(hasSecret ? { encryptedConfig: encryptText(JSON.stringify(credentials)) } : {}), publicConfigJson: JSON.stringify(parsed.data.publicConfig ?? {}) },
    });
    await writeAuditLog({ organizationId: ctx.organization.id, userId: ctx.user.id, action: "project_integration.configured", resourceType: "ProjectIntegration", resourceId: record.id, metadata: { projectId: ctx.project.id, providerSlug: connector.providerSlug } });
    return NextResponse.json({ status: record.status, message: "Configuration saved. Verify the connection to mark it active." });
  }

  const record = await prisma.projectIntegration.findUnique({ where });
  if (!record?.encryptedConfig) return NextResponse.json({ ok: false, error: "Save credentials before testing this connection." }, { status: 400 });
  let credentials: Record<string, string>;
  try { credentials = JSON.parse(decryptText(record.encryptedConfig)); }
  catch { return NextResponse.json({ ok: false, error: "Stored credentials could not be decrypted." }, { status: 500 }); }

  let error: string | null = null;
  let resources: unknown[] | undefined;
  try {
    if (connector.providerSlug === "github") {
      const headers = { Authorization: `Bearer ${credentials.accessToken}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
      const response = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated", { headers, signal: AbortSignal.timeout(8000) });
      if (!response.ok) error = `GitHub rejected the token (HTTP ${response.status}).`;
      else {
        const repos = await response.json() as Array<{ full_name: string; html_url: string; private: boolean; default_branch: string }>;
        resources = repos.map((repo) => ({ name: repo.full_name, url: repo.html_url, private: repo.private, defaultBranch: repo.default_branch }));
        const selected = JSON.parse(record.publicConfigJson).repository;
        if (selected && !repos.some((repo) => repo.full_name === selected)) error = "The selected repository is not accessible to this account.";
        else if (!selected) return NextResponse.json({ ok: true, status: "PENDING", projects: resources, message: "Choose a repository, save it, and verify again to finish linking." });
      }
    } else if (connector.providerSlug === "supabase") {
      const response = await fetch("https://api.supabase.com/v1/projects", { headers: { Authorization: `Bearer ${credentials.accessToken}` }, signal: AbortSignal.timeout(8000) });
      if (!response.ok) error = `Supabase rejected the access token (HTTP ${response.status}).`;
      else {
        const projects = await response.json() as Array<{ id: string; name: string; ref: string }>;
        resources = projects.map((project) => ({ id: project.id, name: project.name, ref: project.ref }));
        const projectRef = JSON.parse(record.publicConfigJson).projectRef;
        if (projectRef && !projects.some((project) => project.ref === projectRef)) error = "The selected Supabase project is not accessible to this account.";
        else if (!projectRef) return NextResponse.json({ ok: true, status: "PENDING", projects: resources, message: "Choose a Supabase project reference, save it, and test again to finish linking." });
      }
    } else {
      return NextResponse.json({ ok: false, status: "PENDING", error: `Credential verification for ${connector.name} requires its OAuth or provider setup to be configured.` }, { status: 412 });
    }
  } catch (err) { error = err instanceof Error ? err.message : "Network error testing the provider."; }

  await prisma.projectIntegration.update({ where: { id: record.id }, data: { status: error ? "ERROR" : "CONNECTED", connectedAt: error ? null : new Date() } });
  if (error) return NextResponse.json({ ok: false, status: "ERROR", error, ...(resources ? { projects: resources } : {}) }, { status: 400 });
  return NextResponse.json({ ok: true, status: "CONNECTED", ...(resources ? { projects: resources } : {}) });
}
