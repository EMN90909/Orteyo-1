"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ActionIcon, Drawer, NavLink, Button, Text, Group, Stack } from "@mantine/core";
import { ArrowLeft, LayoutDashboard, ShieldCheck, Workflow, Users, UserRound, Code2, Settings, LogOut, Menu, Bot, Plug, BookOpen, CreditCard } from "lucide-react";
import { OrteyoLogo } from "@/components/ui/logo";
import { useToast } from "@/components/ui/toast";
import { SettingsDialog } from "@/components/dashboard/settings-dialog";

export interface ShellUser { id: string; name: string; email: string; emailVerifiedAt: string | null }
export interface ShellOrg { id: string; name: string; slug: string; defaultEnvironment: string }
export interface ShellMembership { organizationId: string; organizationName: string; organizationSlug: string; role: string }
export interface ShellProject { id: string; name: string; organizationId: string }

const primary = [
  { id: "overview", label: "Overview", href: "/dashboard", icon: LayoutDashboard, paths: ["/dashboard"] },
  { id: "verification", label: "Verification", href: "/dashboard/verifications", icon: ShieldCheck, paths: ["/dashboard/verifications"] },
  { id: "workflow", label: "Workflow", href: "/dashboard/flows", icon: Workflow, paths: ["/dashboard/flows", "/dashboard/builder", "/dashboard/build-choice", "/dashboard/ai"] },
  { id: "teams", label: "Teams", href: "/dashboard/team", icon: Users, paths: ["/dashboard/team"] },
  { id: "users", label: "Users", href: "/dashboard/businesses", icon: UserRound, paths: ["/dashboard/businesses", "/dashboard/individuals", "/dashboard/verification-history"] },
  { id: "api", label: "API & SDK", href: "/dashboard/api-keys", icon: Code2, paths: ["/dashboard/api-keys", "/dashboard/webhooks", "/dashboard/sdks", "/dashboard/integrations", "/dashboard/connect-github"] },
];
const secondary: Record<string, { label: string; href: string }[]> = {
  users: [{ label: "Businesses", href: "/dashboard/businesses" }, { label: "Individuals", href: "/dashboard/individuals" }, { label: "Verification history", href: "/dashboard/verification-history" }],
  api: [{ label: "API keys", href: "/dashboard/api-keys" }, { label: "Webhooks", href: "/dashboard/webhooks" }, { label: "SDK & installs", href: "/dashboard/sdks" }],
  workflow: [{ label: "Flows", href: "/dashboard/flows" }, { label: "Builder", href: "/dashboard/builder" }, { label: "Charlotte AI", href: "/dashboard/ai" }],
};
const matches = (pathname: string, href: string) => pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/"));

export function DashboardShell({user,organization,activeProject,children}:{
  user: ShellUser; organization: ShellOrg | null; role: string | null;
  memberships: ShellMembership[]; projects: ShellProject[];
  activeProject: { id: string; name: string; organizationId: string; slug: string } | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [mobileOpen,setMobileOpen] = useState(false);
  const [settingsOpen,setSettingsOpen] = useState(false);
  const picker = pathname === "/dashboard/projects";
  const settingsRoute = pathname === "/dashboard/settings";
  const onboarding = pathname === "/dashboard/connect-github";
  const selected = primary.find(item => item.paths.some(path => matches(pathname,path)));
  const tabs = selected ? secondary[selected.id] ?? [] : [];

  useEffect(() => {
    if (!activeProject && !picker && !settingsRoute) router.replace("/dashboard/projects");
  }, [activeProject,picker,settingsRoute,router]);

  async function signOut() {
    try {
      const res = await fetch("/api/auth/signout",{method:"POST"});
      if (!res.ok) throw new Error("Sign out failed");
      router.replace("/auth/signin");router.refresh();
    } catch { toast({title:"Unable to sign out",variant:"error"}); }
  }

  // The project chooser is a standalone screen, regardless of the last selected project.
  if (picker || (onboarding && activeProject) || (!activeProject && settingsRoute)) return <>{children}</>;
  if (!activeProject) return <main aria-busy="true" className="p-8 text-sm text-[#59625B]">Opening projects…</main>;

  const sidebar = <div className="flex h-full min-h-0 flex-col bg-[#F4F5F2]">
    <div className="px-4 pt-5 pb-4">
      <OrteyoLogo href="/dashboard/projects" size="sm"/>
      <Link href="/dashboard/projects" onClick={()=>setMobileOpen(false)} className="mt-7 flex items-center gap-2 text-sm text-[#59625B] hover:text-[#141714]"><ArrowLeft size={15}/> All projects</Link>
      <Text fw={600} size="sm" truncate mt="lg">{activeProject.name}</Text>
      <Text size="xs" c="dimmed" truncate>{organization?.name}</Text>
    </div>
    <nav aria-label="Project navigation" className="min-h-0 flex-1 overflow-auto px-3">
      {primary.map(item=><NavLink key={item.id} component={Link} href={item.href} label={item.label} leftSection={<item.icon size={17}/>} active={selected?.id===item.id} aria-current={selected?.id===item.id?"page":undefined} onClick={()=>setMobileOpen(false)} className="ort-project-nav-link"/>)}
    </nav>
    <div className="border-t border-[#E5E7E2] p-3">
      <NavLink component={Link} href="/docs" label="Documentation" leftSection={<BookOpen size={16}/>}/>
      <NavLink component={Link} href="/dashboard/billing" label="Billing" leftSection={<CreditCard size={16}/>} onClick={()=>setMobileOpen(false)}/>
      <NavLink component="button" type="button" label="Settings" leftSection={<Settings size={16}/>} onClick={()=>{setMobileOpen(false);setSettingsOpen(true);}}/>
      <Group justify="space-between" wrap="nowrap" mt="md" px="xs">
        <div className="min-w-0"><Text size="sm" fw={500} truncate>{user.name}</Text><Text size="xs" c="dimmed" truncate>{user.email}</Text></div>
        <ActionIcon variant="subtle" color="gray" aria-label="Sign out" onClick={signOut}><LogOut size={17}/></ActionIcon>
      </Group>
    </div>
  </div>;

  return <div className="min-h-dvh bg-[#FCFCFA] text-[#141714] lg:flex">
    <aside className="hidden w-[224px] shrink-0 border-r border-[#E5E7E2] lg:block"><div className="sticky top-0 h-dvh">{sidebar}</div></aside>
    <Drawer opened={mobileOpen} onClose={()=>setMobileOpen(false)} title="Project navigation" size={280} padding={0}>{sidebar}</Drawer>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 border-b border-[#E5E7E2] bg-[#FCFCFA]">
        <div className="flex min-h-[64px] items-center justify-between gap-3 px-4 sm:px-7">
          <Group gap="sm" wrap="nowrap" className="min-w-0">
            <ActionIcon variant="subtle" color="gray" aria-label="Open navigation" onClick={()=>setMobileOpen(true)} className="lg:!hidden"><Menu size={20}/></ActionIcon>
            <Text size="sm" c="dimmed" truncate>{activeProject.name}</Text><Text size="sm" c="dimmed">/</Text><Text size="sm" fw={600} truncate>{selected?.label ?? (settingsRoute?"Settings":"Project")}</Text>
          </Group>
          <Group gap="xs" wrap="nowrap"><span className="hidden sm:inline text-xs text-[#59625B]">{organization?.defaultEnvironment || "DEVELOPMENT"}</span><ActionIcon variant="subtle" color="gray" aria-label="Open settings" onClick={()=>setSettingsOpen(true)}><Settings size={18}/></ActionIcon></Group>
        </div>
        {tabs.length>0&&<nav aria-label={selected?.label+" navigation"} className="flex gap-6 overflow-x-auto px-4 sm:px-7">{tabs.map(tab=>{const active=matches(pathname,tab.href);return <Link key={tab.href} href={tab.href} aria-current={active?"page":undefined} className={"shrink-0 border-b-2 px-1 py-3 text-sm font-medium "+(active?"border-[#146447] text-[#146447]":"border-transparent text-[#59625B] hover:text-[#141714]")}>{tab.label}</Link>})}</nav>}
      </header>
      <main key={activeProject.id} className="mx-auto w-full max-w-7xl p-4 sm:p-7 lg:p-9">{children}</main>
    </div>
    {settingsOpen&&<SettingsDialog onClose={()=>setSettingsOpen(false)}/>}
  </div>;
}
