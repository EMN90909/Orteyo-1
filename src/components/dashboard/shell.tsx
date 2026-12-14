"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  Bot,
  Building2,
  CheckCircle2,
  CreditCard,
  GitBranch,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Plug,
  Settings,
  ShieldCheck,
  Users,
  Webhook,
  Workflow,
  X,
} from "lucide-react";
import { OrteyoLogo } from "@/components/ui/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: string | null;
}

export interface ShellOrg {
  id: string;
  name: string;
  slug: string;
  defaultEnvironment: string;
}

export interface ShellMembership {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  role: string;
}

export interface ShellProject { id: string; name: string; organizationId: string }

const NAV_ITEMS = [
  { href: "/dashboard/projects", label: "All Projects", icon: Layers },
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/verifications", label: "Verifications", icon: ShieldCheck },
  { href: "/dashboard/individuals", label: "Individuals", icon: Activity },
  { href: "/dashboard/businesses", label: "Businesses", icon: Building2 },
  { href: "/dashboard/flows", label: "Verification Flows", icon: Layers },
  { href: "/dashboard/builder", label: "Workflow Builder", icon: Workflow },
  { href: "/dashboard/ai", label: "AI & Automation", icon: Bot },
  { href: "/dashboard/integrations", label: "Integrations", icon: Plug },
  { href: "/dashboard/webhooks", label: "Webhooks", icon: Webhook },
  { href: "/dashboard/api-keys", label: "API Keys", icon: KeyRound },
  { href: "/dashboard/sdks", label: "SDKs & Install", icon: GitBranch },
  { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
  { href: "/dashboard/team", label: "Team", icon: Users },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
  { href: "/docs", label: "Documentation", icon: BookOpen },
];

export function DashboardShell({
  user,
  organization,
  role,
  memberships,
  projects,
  activeProject,
  children,
}: {
  user: ShellUser;
  organization: ShellOrg | null;
  role: string | null;
  memberships: ShellMembership[];
  projects: ShellProject[];
  activeProject: { id: string; name: string; organizationId: string; slug: string } | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!activeProject && pathname !== "/dashboard/projects" && pathname !== "/dashboard/build-choice") {
      router.replace("/dashboard/projects?new=1");
    }
  }, [activeProject, pathname, router]);

  const handleSwitchOrg = async (organizationId: string) => {
    const res = await fetch("/api/organizations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "switch", organizationId }),
    });
    if (!res.ok) { toast({title:"Unable to switch organization",variant:"error"}); return; }
    if (res.ok) {
      toast({ title: "Switched organization", variant: "success" });
      router.refresh();
    }
  };

  const handleSwitchProject = async (projectId: string) => {
    const res = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "switch", projectId }) });
    if (res.ok) { toast({ title: "Project switched", variant: "success" }); router.refresh(); } else { toast({title:"Unable to switch project",variant:"error"}); }
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/auth/signin");
    router.refresh();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#F4F5F2] border-r border-[#E5E7E2] overflow-hidden">
      <div className="min-h-0 flex flex-1 flex-col">
        <div className="flex shrink-0 h-16 items-center justify-between px-5 border-b border-[#e5e8e0]">
          <OrteyoLogo href="/dashboard" size="sm" />
          <button
            onClick={() => setMobileOpen(false)}
            aria-label="Toggle navigation" className="lg:hidden text-[#59625B] hover:text-[#141714]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[#e5e8e0] p-3">
          <label className="block px-2 text-[10px] font-semibold uppercase tracking-wider text-[#70776f]">Project</label>
          <select value={activeProject?.id ?? ""} onChange={(e) => e.target.value === "__new" ? router.push("/dashboard/projects?new=1") : handleSwitchProject(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#e5e8e0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1a1d1a]">
            <option value="" disabled>Select a project</option>
            {projects.filter((p) => p.organizationId === organization?.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="__new">+ Create new project</option>
          </select>
          <Link href="/dashboard/projects" className="mt-2 block px-2 text-[11px] text-[#4a8f5a] hover:underline">View all projects</Link>
        </div>

        {/* Organization Switcher */}
        <div className="p-3 border-b border-[#e5e8e0]">
          <label className="block px-2 text-[10px] font-semibold uppercase tracking-wider text-[#70776f]">
            Organization
          </label>
          <select
            value={organization?.id || ""}
            onChange={(e) => handleSwitchOrg(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#e5e8e0] bg-[#ffffff] px-2.5 py-1.5 text-xs font-medium text-[#1a1d1a] focus:border-[#4a8f5a] focus:outline-none"
          >
            {memberships.map((m) => (
              <option key={m.organizationId} value={m.organizationId}>
                {m.organizationName} ({m.role})
              </option>
            ))}
          </select>
        </div>

        <nav className="space-y-0.5 p-3 overflow-y-auto min-h-0 flex-1">
          {NAV_ITEMS.map((item, index) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            return (
              <React.Fragment key={item.href}>
              {({0:"Workspace",2:"Verification",5:"Build",8:"Developer",12:"Organization"} as Record<number,string>)[index] && <p className="px-3 pb-1 pt-4 text-[11px] font-semibold text-[#59625B]">{({0:"Workspace",2:"Verification",5:"Build",8:"Developer",12:"Organization"} as Record<number,string>)[index]}</p>}
              <Link
                aria-current={active?"page":undefined}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-white text-[#146447] border border-[#E5E7E2]"
                    : "text-[#70776f] hover:bg-[#ffffff] hover:text-[#1a1d1a] border border-transparent"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-[#4a8f5a]" : ""}`} />
                {item.label}
              </Link></React.Fragment>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#e5e8e0] p-3">
        <div className="flex items-center justify-between rounded-lg bg-[#ffffff] px-3 py-2.5 border border-[#e5e8e0]">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-[#1a1d1a]">{user.name}</p>
            <p className="truncate text-[11px] text-[#70776f]">{user.email}</p>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            className="ml-2 text-[#70776f] hover:text-[#c64843] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  if (pathname === "/dashboard/connect-github" && activeProject) return <>{children}</>;

  return (
    <div className="flex min-h-screen bg-[#FCFCFA] text-[#141714]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-screen">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 h-full">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap gap-2 py-2 items-center justify-between border-b border-[#e5e8e0] bg-[#FCFCFA] px-4 sm:px-6 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}
              className="lg:hidden text-[#70776f] hover:text-[#1a1d1a]"
            >
              <Menu className="h-5 w-5" />
            </button>
            {activeProject && <Badge variant="default">{activeProject.name}</Badge>}
            <Badge
              variant={
                organization?.defaultEnvironment === "PRODUCTION" ? "success" : "warning"
              }
            >
              <GitBranch className="h-3 w-3" />
              {organization?.defaultEnvironment || "DEVELOPMENT"}
            </Badge>
            {role && <Badge variant="default">{role}</Badge>}
            {user.emailVerifiedAt ? (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#4ca56a]">
                <CheckCircle2 className="h-3 w-3" />
                Email verified
              </span>
            ) : (
              <Link
                href="/dashboard/settings"
                className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#b67b2e] hover:underline"
              >
                Verify email in Settings
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Link href="/dashboard/ai">
              <Button variant="secondary" size="sm">
                <Bot className="h-3.5 w-3.5 text-[#756ca0]" />
                Charlotte AI
              </Button>
            </Link>
            <Link href="/dashboard/verifications">
              <Button size="sm">New Verification</Button>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
