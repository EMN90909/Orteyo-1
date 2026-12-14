import React from "react";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard/shell";
import { prisma } from "@/lib/prisma";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) {
    redirect("/auth/signin");
  }

  const projects = await prisma.project.findMany({
    where: {
      organizationId: { in: ctx.memberships.map((m) => m.organizationId) }, status: "ACTIVE",
      OR: [
        { members: { some: { userId: ctx.user.id } } },
        { organization: { members: { some: { userId: ctx.user.id, role: { in: ["OWNER", "ADMIN"] } } } } },
      ],
    },
    select: { id: true, name: true, organizationId: true },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <DashboardShell
      user={{
        id: ctx.user.id,
        name: ctx.user.name,
        email: ctx.user.email,
        emailVerifiedAt: ctx.user.emailVerifiedAt
          ? ctx.user.emailVerifiedAt.toISOString()
          : null,
      }}
      organization={ctx.organization}
      role={ctx.role}
      memberships={ctx.memberships}
      projects={projects}
      activeProject={ctx.project}
    >
      {children}
    </DashboardShell>
  );
}
