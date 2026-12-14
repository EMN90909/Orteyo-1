"use client";
import {useState} from "react";
import {Button, SegmentedControl, Paper, Stack, Text, Title, Group} from "@mantine/core";
import {Check, Fingerprint, Building2, Layers, Code2} from "lucide-react";
import Link from "next/link";

const plans=[
 {name:"Sandbox",price:"$0",interval:"For testing and development",description:"Build and test verification flows.",icon:Fingerprint,features:["Test API keys","Visual flow builder","Webhook testing and replay","MCP server access"],cta:"Start for free"},
 {name:"Growth",price:"$1.50",interval:"Per individual check",description:"Production verification with flexible billing controls.",icon:Layers,features:["Document OCR and authenticity","Liveness and face matching","Business registry caching","Pass-through and markup billing"],cta:"Get started"},
 {name:"Enterprise",price:"Custom",interval:"Volume-based pricing",description:"Infrastructure shaped around your requirements.",icon:Building2,features:["Dedicated storage options","Custom retention policies","Multi-region webhook delivery","Priority engineering support"],cta:"Contact our team"}
];
export function PricingSection({standalone=false}:{standalone?:boolean}){
 const [view,setView]=useState("plans");
 return <section id="pricing" className="ort-pricing">
   <div className="ort-pricing-inner">
     {standalone?<h1 className="ort-pricing-heading">Pricing</h1>:<h2 className="ort-pricing-heading">Pricing</h2>}
     <p className="ort-pricing-intro">Build and test for free, then scale your verification infrastructure.</p>
     <Group justify="center" my="xl"><SegmentedControl value={view} onChange={setView} data={[{label:"Plans",value:"plans"},{label:"API",value:"api"}]}/></Group>
     {view==="plans"?<div className="ort-pricing-grid">{plans.map(plan=>{const Icon=plan.icon;return <Paper key={plan.name} withBorder radius="md" p="xl" className="ort-price-plan">
       <Stack gap="xs"><Icon strokeWidth={1.4} size={35}/><Title order={3} className="ort-price-name">{plan.name}</Title><Text size="sm" className="ort-price-desc">{plan.description}</Text><Text fw={650} size="xl" mt="sm">{plan.price}</Text><Text size="sm" c="dimmed">{plan.interval}</Text></Stack>
       <Button component={Link} href="/auth/signup" fullWidth color="dark" className="ort-price-cta">{plan.cta}</Button>
       <Stack gap="sm" className="ort-price-features">{plan.features.map(feature=><Group key={feature} wrap="nowrap" align="flex-start" gap="xs"><Check size={15} className="shrink-0 mt-1"/><Text size="sm">{feature}</Text></Group>)}</Stack>
     </Paper>})}</div>:<Paper withBorder p="xl" radius="md" maw={650} mx="auto"><Stack gap="md"><Code2 size={32}/><Title order={3}>Verification API</Title><Text size="sm">Use test keys to develop your integration. The current public Growth rate is $1.50 per individual check. Other check types and enterprise rates depend on configuration.</Text><Button component={Link} href="/docs" color="dark">Read the API documentation</Button></Stack></Paper>}
   </div>
 </section>;
}
