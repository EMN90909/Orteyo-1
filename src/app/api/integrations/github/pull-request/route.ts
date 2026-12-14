import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { decryptText, randomToken } from "@/lib/crypto";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";

type GitHubRepo = { full_name: string; default_branch: string };

export async function POST() {
  const ctx = await getSessionContext();
  if (!ctx?.organization || !ctx.role || !ctx.project) return NextResponse.json({ error: "Select a project to generate its SDK." }, { status: 409 });
  if (!hasPermission(ctx.role, "integrations:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const integration = await prisma.projectIntegration.findUnique({ where: { projectId_providerSlug: { projectId: ctx.project.id, providerSlug: "github" } } });
  if (integration?.status !== "CONNECTED" || !integration.encryptedConfig) return NextResponse.json({ error: "Connect and verify GitHub first." }, { status: 412 });
  const credentials = JSON.parse(decryptText(integration.encryptedConfig)) as { accessToken?: string };
  const config = JSON.parse(integration.publicConfigJson) as { repository?: string };
  if (!credentials.accessToken || !config.repository || !config.repository.includes("/")) return NextResponse.json({ error: "Select a GitHub repository first." }, { status: 412 });
  const [owner, repo] = config.repository.split("/", 2);
  const environment = await prisma.projectEnvironment.findFirst({ where: { projectId: ctx.project.id }, orderBy: { createdAt: "asc" } });
  const headers = { Authorization: `Bearer ${credentials.accessToken}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  const call = async (path: string, init?: RequestInit) => {
    const response = await fetch(`https://api.github.com${path}`, { ...init, headers: { ...headers, ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(15000) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.message === "string" ? data.message : `GitHub API error (${response.status})`);
    return data;
  };

  try {
    const repository = await call(`/repos/${owner}/${repo}`) as GitHubRepo;
    const base = repository.default_branch;
    const sourceRef = await call(`/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(base)}`) as { object: { sha: string } };
    const branch = `orteyo/sdk-${randomToken(5).toLowerCase()}`;
    await call(`/repos/${owner}/${repo}/git/refs`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: sourceRef.object.sha }) });
    const files: Record<string, string> = {
      "src/lib/orteyo.ts": `const baseUrl = process.env.ORTEYO_API_URL || "https://api.orteyo.com";\nconst apiKey = process.env.ORTEYO_SECRET_KEY;\nif (!apiKey) throw new Error("ORTEYO_SECRET_KEY is required");\n\nexport async function createIdentityVerification(input: { full_name: string; document_type: "PASSPORT" | "NATIONAL_ID" | "DRIVING_LICENCE" | "OTHER"; email?: string }) {\n  const response = await fetch(\`${"${baseUrl}"}/api/v1/verifications/individual\`, { method: "POST", headers: { Authorization: \`Bearer \${apiKey}\`, "Content-Type": "application/json" }, body: JSON.stringify(input) });\n  if (!response.ok) throw new Error(\`Orteyo request failed: \${response.status}\`);\n  return response.json();\n}\n`,
      "src/app/api/verification/route.ts": `import { NextResponse } from "next/server";\nimport { createIdentityVerification } from "@/lib/orteyo";\n\nexport async function POST(request: Request) {\n  const input = await request.json();\n  const result = await createIdentityVerification(input);\n  return NextResponse.json(result, { status: 201 });\n}\n`,
      "orteyo-integration.md": `# Orteyo integration\n\nProject: ${ctx.project.name}\nPublic project identifier: ${environment?.publicId ?? "Not configured"}\n\n1. Add ORTEYO_SECRET_KEY to your deployment secrets. Create it under Project → API Keys. Never expose it to browser code.\n2. Call POST /api/verification from your application server.\n3. Handle the returned verification reference and status on your server.\n\nThe generated helper uses the Orteyo REST API and keeps credentials server-side.`,
    };
    for (const [path, content] of Object.entries(files)) {
      const existing = await call(`/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`).catch(() => null) as { sha?: string } | null;
      await call(`/repos/${owner}/${repo}/contents/${path}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: `Add Orteyo SDK integration: ${path}`, content: Buffer.from(content).toString("base64"), branch, ...(existing?.sha ? { sha: existing.sha } : {}) }) });
    }
    const pull = await call(`/repos/${owner}/${repo}/pulls`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: `Add Orteyo integration for ${ctx.project.name}`, head: branch, base, body: `Adds a server-side Orteyo API helper and Next.js route for project ${ctx.project.name}.\n\nNo secrets are included. Configure ORTEYO_SECRET_KEY in deployment settings before merging.` }) }) as { html_url: string; number: number };
    await prisma.projectSDK.create({ data: { projectId: ctx.project.id, language: "typescript", framework: "nextjs", repository: config.repository, branch, pullRequestUrl: pull.html_url, status: "PULL_REQUEST_OPEN" } });
    await writeAuditLog({ organizationId: ctx.organization.id, userId: ctx.user.id, action: "project_integration.github_pull_request_created", resourceType: "Project", resourceId: ctx.project.id, metadata: { pullRequestNumber: pull.number, repository: config.repository } });
    return NextResponse.json({ pullRequestUrl: pull.html_url, branch, repository: config.repository }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not generate GitHub pull request." }, { status: 502 });
  }
}
