import React from "react";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard/shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) {
    redirect("/auth/signin");
  }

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
    >
      {children}
    </DashboardShell>
  );
}
