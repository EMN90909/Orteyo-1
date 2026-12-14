import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.project) return NextResponse.json({ error: "Select a project to view individuals." }, { status: 409 });

  const individuals = await prisma.individual.findMany({
    where: { organizationId: ctx.organization.id, projectId: ctx.project.id },
    include: {
      verifications: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, reference: true, status: true, riskScore: true, createdAt: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ individuals });
}
