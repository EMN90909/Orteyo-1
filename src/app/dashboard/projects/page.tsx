"use client";
import {useEffect,useState} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import {Button,Paper,TextInput,Textarea,NativeSelect,Modal,Stack,Group,Text,Title,Alert,Skeleton,UnstyledButton} from "@mantine/core";
import {ArrowUpRight,Plus,FolderOpen} from "lucide-react";
import {OrteyoLogo} from "@/components/ui/logo";
type Project={id:string;name:string;slug:string;description:string|null;updatedAt:string;organization:{id:string;name:string}};
type Membership={organizationId:string;organizationName:string;role:string};

export default function ProjectsPage(){
 const router=useRouter(),params=useSearchParams();
 const [projects,setProjects]=useState<Project[]>([]),[orgs,setOrgs]=useState<Membership[]>([]),[orgId,setOrgId]=useState(""),[name,setName]=useState(""),[description,setDescription]=useState(""),[collaborators,setCollaborators]=useState("");
 const [open,setOpen]=useState(params.get("new")==="1"),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[opening,setOpening]=useState(""),[error,setError]=useState(""),[formError,setFormError]=useState(""),[retry,setRetry]=useState(0);
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError("");
  const get=async(url:string)=>{const r=await fetch(url,{signal:controller.signal});const d=await r.json();if(!r.ok)throw Error(d.error||"Unable to load projects");return d;};
  Promise.all([get("/api/projects"),get("/api/organizations")]).then(([p,o])=>{
    const list:Membership[]=(o.memberships||[]).filter((m:Membership)=>["OWNER","ADMIN","DEVELOPER"].includes(m.role));
    setProjects(p.projects||[]);setOrgs(list);setOrgId(list.find(m=>m.organizationId===o.activeOrganization?.id)?.organizationId||list[0]?.organizationId||"");
  }).catch(e=>{if(!controller.signal.aborted)setError(e.message||"Could not load projects");}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[retry]);
 async function post(body:object){const r=await fetch("/api/projects",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||"Request failed");return d;}
 async function selectProject(id:string){if(opening||busy)return;setOpening(id);setError("");try{await post({action:"switch",projectId:id});router.push("/dashboard");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Unable to open project");setOpening("");}}
 async function createProject(e:React.FormEvent){e.preventDefault();setBusy(true);setFormError("");try{await post({name,description,organizationId:orgId,collaborators:collaborators.split(/[\n,;]/).map(v=>v.trim()).filter(Boolean)});setOpen(false);router.push("/dashboard");router.refresh();}catch(e){setFormError(e instanceof Error?e.message:"Unable to create project");}finally{setBusy(false);}}
 const showCreate=()=>{setFormError("");setOpen(true);};
 return <main className="min-h-dvh bg-[#FCFCFA] text-[#141714]">
  <div className="mx-auto max-w-[1100px] px-5 py-8 sm:px-10">
   <OrteyoLogo href="/dashboard/projects"/>
   <div className="mt-16 mb-8 flex flex-wrap items-end justify-between gap-4"><div><Title order={1} fw={600} className="tracking-tight">Projects</Title><Text c="dimmed" size="sm" mt={6}>Select an application to manage its verification workspace.</Text></div>{!loading&&projects.length>0&&orgs.length>0&&<Button leftSection={<Plus size={17}/>} onClick={showCreate} disabled={!!opening}>Create project</Button>}</div>
   {error&&<Alert color="red" role="alert" mb="md">{error} <Button variant="subtle" size="xs" onClick={()=>setRetry(v=>v+1)}>Retry</Button></Alert>}
   {loading?<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0,1,2].map(i=><Skeleton key={i} height={148}/>)}</div>:projects.length===0&&!error?<div className="flex min-h-[48vh] flex-col items-center justify-center text-center"><FolderOpen size={34} strokeWidth={1.4} color="#59625B"/><Title order={2} size="h3" mt="lg">Create your first project</Title><Text size="sm" c="dimmed" maw={380} mt="xs">Your workflows, verification records and developer credentials will live here.</Text>{orgs.length?<Button mt="xl" leftSection={<Plus size={17}/>} onClick={showCreate}>Create project</Button>:<Text mt="lg" size="sm">Ask an organization administrator for project access.</Text>}</div>:<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{projects.map(project=><UnstyledButton key={project.id} onClick={()=>selectProject(project.id)} disabled={!!opening||busy} aria-label={"Open "+project.name} className="rounded-lg text-left focus-visible:outline-[#146447]"><Paper withBorder radius="md" p="lg" className="h-full min-h-[150px] transition hover:border-[#146447]"><Group justify="space-between" wrap="nowrap" align="flex-start"><div className="min-w-0"><Text fw={600} truncate>{project.name}</Text><Text size="xs" c="dimmed" mt={4}>{project.organization.name}</Text></div><ArrowUpRight size={18} className="shrink-0 text-[#59625B]"/></Group><Text size="sm" mt="lg" lineClamp={2} c="dimmed">{project.description||project.slug}</Text><Text size="xs" mt="md" c="dimmed">{opening===project.id?"Opening…":"Open project"}</Text></Paper></UnstyledButton>)}</div>}
  </div>
  <Modal opened={open&&!loading&&orgs.length>0} onClose={()=>{if(!busy)setOpen(false);}} title="Create project" centered size="md" closeOnEscape={!busy} closeOnClickOutside={!busy}>
   <form onSubmit={createProject}><Stack gap="md"><TextInput label="Project name" required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.currentTarget.value)} placeholder="Acme Marketplace"/><NativeSelect label="Organization" required data={orgs.map(o=>({value:o.organizationId,label:o.organizationName}))} value={orgId} onChange={e=>setOrgId(e.currentTarget.value)}/><Textarea label="Description (optional)" maxLength={300} value={description} onChange={e=>setDescription(e.currentTarget.value)}/><Textarea label="Collaborators (optional)" description="Separate email addresses with commas." value={collaborators} onChange={e=>setCollaborators(e.currentTarget.value)}/>{formError&&<Alert color="red" role="alert">{formError}</Alert>}<Group justify="flex-end"><Button type="button" variant="default" disabled={busy} onClick={()=>setOpen(false)}>Cancel</Button><Button type="submit" loading={busy}>Create project</Button></Group></Stack></form>
  </Modal>
 </main>;
}
