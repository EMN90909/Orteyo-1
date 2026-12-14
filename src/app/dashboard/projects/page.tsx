"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Boxes, Plus, Sparkles, Workflow } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type Project = { id: string; name: string; slug: string; description: string | null; updatedAt: string; organization: { id: string; name: string }; integrations: { providerSlug: string; status: string }[] };

export default function ProjectsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [orgs, setOrgs] = useState<{ organizationId: string; organizationName: string }[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [collaborators, setCollaborators] = useState("");
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(params.get("new") === "1");
  const [loading, setLoading] = useState(true);
  const [error,setError]=useState("");

  useEffect(() => {
    Promise.all([fetch("/api/projects").then((r) => {if(!r.ok)throw new Error("Projects unavailable");return r.json();}), fetch("/api/organizations").then((r) => {if(!r.ok)throw new Error("Organizations unavailable");return r.json();})])
      .then(([p, o]) => { setProjects(p.projects ?? []); const list = o.memberships ?? []; setOrgs(list); setOrganizationId(o.activeOrganization?.id ?? list[0]?.organizationId ?? ""); })
      .catch(()=>setError("Unable to load workspace projects. Refresh to try again."))
      .finally(() => setLoading(false));
  }, []);

  const createProject = async (event: React.FormEvent) => {
    event.preventDefault(); setCreating(true);
    try {
      const res = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description, organizationId, collaborators: collaborators.split(/[\n,;]/).map((v) => v.trim()).filter(Boolean) }) });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Could not create project", description: data.error, variant: "error" }); return; }
      router.push("/dashboard/connect-github"); router.refresh();
    } catch {toast({title:"Unable to connect",variant:"error"});} finally { setCreating(false); }
  };

  const openProject = async (projectId: string) => {
    const res=await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "switch", projectId }) }).catch(()=>null); if(!res?.ok){toast({title:"Unable to open project",variant:"error"});return;}
    router.push("/dashboard"); router.refresh();
  };

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs uppercase tracking-widest text-[#756ca0]">Workspace</p><h1 className="mt-1 text-2xl font-semibold">Projects</h1><p className="mt-1 text-sm text-[#70776f]">Each project has its own workflows, credentials, integrations, and activity.</p></div><Button onClick={() => setShowForm(!showForm)}><Plus className="h-4 w-4"/>New project</Button></div>
    {showForm && <Card><CardHeader><CardTitle>Create your first project</CardTitle><CardDescription>Projects are where you build, configure, and manage identity verification for your applications.</CardDescription></CardHeader><CardContent><form onSubmit={createProject} className="grid gap-4 max-w-xl mx-auto">
      <label className="space-y-1 text-xs">Project name<Input required minLength={2} maxLength={80} placeholder="Acme Marketplace" value={name} onChange={(e) => setName(e.target.value)}/></label>
      <label className="space-y-1 text-xs">Organization<select required value={organizationId} onChange={(e) => setOrganizationId(e.target.value)} className="mt-1 w-full rounded-lg border border-[#e5e8e0] bg-white p-2.5 text-sm">{orgs.map((o) => <option key={o.organizationId} value={o.organizationId}>{o.organizationName}</option>)}</select></label>
      <label className="space-y-1 text-xs ">Description (optional)<Input maxLength={300} placeholder="Identity verification for marketplace buyers and sellers" value={description} onChange={(e) => setDescription(e.target.value)}/></label>
      <label className="space-y-1 text-xs ">Add collaborators by email (optional)<textarea rows={2} placeholder="alex@example.com, sam@example.com" value={collaborators} onChange={(e) => setCollaborators(e.target.value)} className="mt-1 w-full rounded-lg border border-[#e5e8e0] bg-white p-2.5 text-sm"/><span className="block text-[11px] text-[#70776f]">Collaborators who are already organization members are added now. You can invite other people later from team settings.</span></label>
      <div className="flex gap-2 "><Button type="submit" loading={creating}>Create project</Button><Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button></div>
    </form></CardContent></Card>}
    {error ? <p role="alert" className="border rounded-lg p-5 text-sm">{error}</p> : loading ? <div className="py-16 text-center text-sm text-[#70776f]">Loading projects…</div> : projects.length === 0 ? <Card><CardContent className="flex flex-col items-center py-16 text-center"><Boxes className="h-9 w-9 text-[#756ca0]"/><h2 className="mt-4 text-lg font-semibold">Create your first project</h2><p className="mt-2 max-w-md text-sm text-[#70776f]">Start with an application, then build a verification experience with Charlotte AI or the visual workflow editor.</p><Button className="mt-5" onClick={() => setShowForm(true)}>Create your first project</Button></CardContent></Card> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{projects.map((p) => <Card key={p.id} className="cursor-pointer transition hover:border-[#756ca0]/50" onClick={() => openProject(p.id)}><CardHeader><div className="flex justify-between gap-3"><div><CardTitle>{p.name}</CardTitle><CardDescription className="mt-1">{p.organization.name}</CardDescription></div><ArrowRight className="h-4 w-4 text-[#70776f]"/></div></CardHeader><CardContent><p className="text-xs text-[#70776f]">Project ID <code className="text-[#1a1d1a]">{p.slug}</code></p>{p.description && <p className="mt-3 line-clamp-2 text-sm">{p.description}</p>}<div className="mt-4 flex flex-wrap gap-2">{p.integrations.filter((i) => i.status === "CONNECTED").map((i) => <span key={i.providerSlug} className="rounded-full border px-2 py-1 text-[10px]">{i.providerSlug}</span>)}{!p.integrations.some((i) => i.status === "CONNECTED") && <span className="text-xs text-[#70776f]">No integrations yet</span>}</div></CardContent></Card>)}</div>}
    <div className="flex flex-wrap gap-3"><Link href="/dashboard/build-choice"><Button variant="secondary"><Sparkles className="h-4 w-4"/>Build options</Button></Link><Link href="/dashboard/builder"><Button variant="ghost"><Workflow className="h-4 w-4"/>Workflow Builder</Button></Link></div>
  </div>;
}
