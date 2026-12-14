import Link from "next/link";
import {redirect} from "next/navigation";
import {getSessionContext} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {Paper,Text,Title,Group,Button,Table} from "@mantine/core";
import {ArrowRight,Plus} from "lucide-react";
import {StatusBadge} from "@/components/ui/badge";
import {formatDateTime} from "@/lib/utils";

export default async function OverviewPage(){
 const ctx=await getSessionContext();
 if(!ctx)redirect("/auth/signin");
 if(!ctx.project||!ctx.organization)redirect("/dashboard/projects");
 const where={projectId:ctx.project.id,organizationId:ctx.organization.id};
 const [project,counts,recent]=await Promise.all([
  prisma.project.findFirst({where:{id:ctx.project.id,organizationId:ctx.organization.id},select:{name:true,slug:true,description:true,createdAt:true}}),
  prisma.verification.groupBy({by:["status"],where,_count:{_all:true}}),
  prisma.verification.findMany({where,orderBy:{createdAt:"desc"},take:8,select:{id:true,reference:true,type:true,status:true,createdAt:true,individual:{select:{fullName:true}},business:{select:{companyName:true}}}})
 ]);
 const count=(status:string)=>counts.find(c=>c.status===status)?._count._all??0;
 const total=counts.reduce((n,c)=>n+c._count._all,0);
 const summary=[{label:"Open verifications",value:count("PENDING")+count("PROCESSING")+count("NEEDS_REVIEW"),note:"Pending, processing or in review"},{label:"Needs review",value:count("NEEDS_REVIEW"),note:"Awaiting a review decision"},{label:"Verified",value:count("VERIFIED"),note:"Completed successfully"},{label:"Rejected",value:count("REJECTED"),note:"Unsuccessful verifications"}];
 return <div className="space-y-8">
  <div className="flex flex-wrap items-start justify-between gap-4"><div><Title order={1} fw={600} className="tracking-tight">Overview</Title><Text c="dimmed" size="sm" mt={6}>{project?.description||"Manage verification activity and setup for this project."}</Text></div><Button component={Link} href="/dashboard/verifications" leftSection={<Plus size={17}/>}>New verification</Button></div>
  <Paper withBorder radius="md" p="lg"><Group justify="space-between" align="flex-start"><div><Text size="xs" c="dimmed">Project</Text><Text fw={600} size="lg" mt={3}>{project?.name??ctx.project.name}</Text><Text size="sm" c="dimmed" mt={3}>{project?.slug??ctx.project.slug}</Text></div><div><Text size="xs" c="dimmed">Total verifications</Text><Text fw={600} size="xl">{total}</Text></div></Group></Paper>
  <section><Title order={2} size="h4" mb="md">Verification status</Title><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{summary.map(item=><Paper withBorder radius="md" p="lg" key={item.label}><Text size="sm" c="dimmed">{item.label}</Text><Text fw={600} size="28px" mt="xs" className="tabular-nums">{item.value}</Text><Text size="xs" c="dimmed" mt={4}>{item.note}</Text></Paper>)}</div></section>
  <section><Group justify="space-between" mb="md"><Title order={2} size="h4">Recent verifications</Title><Button component={Link} href="/dashboard/verification-history" variant="subtle" size="sm" rightSection={<ArrowRight size={15}/>}>View history</Button></Group><Paper withBorder radius="md" className="overflow-hidden">{recent.length===0?<div className="p-8 text-center"><Text fw={500}>No verifications yet</Text><Text size="sm" c="dimmed" mt={6}>Start your first verification to see its status here.</Text><Button component={Link} href="/dashboard/verifications" mt="md" variant="default">Start verification</Button></div>:<Table.ScrollContainer minWidth={540}><Table verticalSpacing="md"><Table.Thead><Table.Tr><Table.Th>Reference</Table.Th><Table.Th>Subject</Table.Th><Table.Th>Status</Table.Th><Table.Th>Created</Table.Th></Table.Tr></Table.Thead><Table.Tbody>{recent.map(v=><Table.Tr key={v.id}><Table.Td><Link className="font-mono text-sm text-[#146447] hover:underline" href={"/dashboard/verification-history?id="+encodeURIComponent(v.id)}>{v.reference}</Link></Table.Td><Table.Td>{v.individual?.fullName||v.business?.companyName||v.type}</Table.Td><Table.Td><StatusBadge status={v.status}/></Table.Td><Table.Td>{formatDateTime(v.createdAt.toISOString())}</Table.Td></Table.Tr>)}</Table.Tbody></Table></Table.ScrollContainer>}</Paper></section>
  <section><Title order={2} size="h4" mb="md">Project setup</Title><Paper withBorder radius="md" className="divide-y divide-[#E5E7E2]">{[{title:"Verification workflows",desc:"Create and publish verification experiences.",href:"/dashboard/flows"},{title:"API keys & SDKs",desc:"Connect this project to your application.",href:"/dashboard/api-keys"},{title:"Integrations",desc:"Manage connected services.",href:"/dashboard/integrations"},{title:"Team access",desc:"Manage members and invitations.",href:"/dashboard/team"}].map(item=><Link key={item.href} href={item.href} className="flex items-center justify-between gap-4 p-4 hover:bg-[#F4F5F2]"><div><Text fw={500} size="sm">{item.title}</Text><Text c="dimmed" size="sm" mt={4}>{item.desc}</Text></div><ArrowRight size={17} className="shrink-0 text-[#59625B]"/></Link>)}</Paper></section>
 </div>;
}
