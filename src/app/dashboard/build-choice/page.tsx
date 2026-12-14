"use client";

import Link from "next/link";
import { ArrowLeft, Sparkles, Workflow } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function BuildChoicePage() {
  return <div className="mx-auto max-w-5xl space-y-8 py-8">
    <Link href="/dashboard/projects" className="inline-flex items-center gap-2 text-xs text-[#70776f] hover:text-[#1a1d1a]"><ArrowLeft className="h-3.5 w-3.5"/>Projects</Link>
    <div className="text-center"><Link href="/dashboard/connect-github" className="mb-4 inline-block text-sm text-[#146447] underline">Connect a GitHub repository</Link><p className="text-xs uppercase tracking-[0.2em] text-[#756ca0]">Your project is ready</p><h1 className="mt-3 text-3xl font-semibold">How would you like to build?</h1><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#70776f]">Create your verification experience with AI or build it yourself using our visual workflow editor.</p></div>
    <div className="grid gap-5 md:grid-cols-2">
      <Card className="border-[#756ca0]/30 bg-gradient-to-br from-[#756ca0]/10 to-transparent"><CardContent className="flex h-full flex-col p-7"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#756ca0]/15 text-[#756ca0]"><Sparkles className="h-6 w-6"/></div><h2 className="mt-5 text-xl font-semibold">Build with AI</h2><p className="mt-2 flex-1 text-sm leading-6 text-[#70776f]">Describe what you want to build. Charlotte AI will draft a verification workflow with pages and steps for you to review.</p><Link href="/dashboard/ai" className="mt-6"><Button className="w-full">Build with AI</Button></Link></CardContent></Card>
      <Card className="border-[#e34b55]/25 bg-gradient-to-br from-[#e34b55]/5 to-transparent"><CardContent className="flex h-full flex-col p-7"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#e34b55]/10 text-[#e34b55]"><Workflow className="h-6 w-6"/></div><h2 className="mt-5 text-xl font-semibold">Build manually</h2><p className="mt-2 flex-1 text-sm leading-6 text-[#70776f]">Design your verification experience yourself using the visual drag-and-drop workflow builder.</p><Link href="/dashboard/builder" className="mt-6"><Button variant="secondary" className="w-full">Build manually</Button></Link></CardContent></Card>
    </div>
  </div>;
}
