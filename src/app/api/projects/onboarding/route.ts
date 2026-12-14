import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx?.project) return NextResponse.json({ error: "Select a project." }, { status: 409 });
  const projectId = ctx.project.id;
  const [workflowCount, publishedCount, integrationCount, keyCount, sdkCount, testCount] = await Promise.all([
    prisma.verificationFlow.count({ where: { projectId } }),
    prisma.verificationFlow.count({ where: { projectId, status: "PUBLISHED" } }),
    prisma.projectIntegration.count({ where: { projectId, status: "CONNECTED" } }),
    prisma.apiKey.count({ where: { projectId, revokedAt: null } }),
    prisma.projectSDK.count({ where: { projectId, status: { in: ["GENERATED", "PULL_REQUEST_OPEN", "INSTALLED"] } } }),
    prisma.verification.count({ where: { projectId } }),
  ]);
  return NextResponse.json({ project: ctx.project, steps: [
    { id: "workflow", label: "Build a workflow", href: "/dashboard/build-choice", done: workflowCount > 0 },
    { id: "integration", label: "Configure integrations", href: "/dashboard/integrations", done: integrationCount > 0 },
    { id: "key", label: "Generate API keys", href: "/dashboard/api-keys", done: keyCount > 0 },
    { id: "sdk", label: "Install the SDK", href: "/dashboard/sdks", done: sdkCount > 0 },
    { id: "test", label: "Run a test verification", href: "/dashboard/verifications", done: testCount > 0 },
    { id: "publish", label: "Publish your project workflow", href: "/dashboard/builder", done: publishedCount > 0 },
  ] });
}
