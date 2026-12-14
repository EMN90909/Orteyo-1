"use client";

import { useState } from "react";
import { Accordion, ActionIcon, Button, Group, Menu, Paper, SegmentedControl } from "@mantine/core";
import { PricingSection } from "@/components/marketing/pricing";
import Link from "next/link";
import { OrteyoLogo } from "@/components/ui/logo";
import {
  ArrowDownRight,
  ArrowUpRight,
  Menu as MenuIcon,
  Plug,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  ChevronDown,
  CircleCheck,
  Code2,
  Database,
  FileCheck2,
  Fingerprint,
  LockKeyhole,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Webhook,
  Zap,
} from "lucide-react";

const faqs = [
  {
    q: "How does Orteyo separate OCR from document authenticity?",
    a: "OCR reads text from an image. Orteyo separately checks expiry, image quality, manipulation signals, and consistency before returning a verification decision.",
  },
  {
    q: "How does business verification caching protect tenant privacy?",
    a: "Only public corporate registry facts are eligible for caching. Tenant uploads, internal notes, and customer metadata stay private to each organization.",
  },
  {
    q: "Are government ID images stored permanently?",
    a: "No. Documents are encrypted at rest, served only through short-lived signed URLs, and purged after your configured retention period.",
  },
  {
    q: "Can I connect an AI assistant to Orteyo?",
    a: "Yes. Orteyo provides authenticated MCP tools for authorized clients to inspect verification status, run business lookups, and draft flows without exposing raw identity documents.",
  },
];

const snippets = {
  js: `const result = await fetch("https://api.orteyo.dev/api/v1/verifications/individual", {\n  method: "POST",\n  headers: {\n    Authorization: "Bearer ort_test_…",\n    "Content-Type": "application/json",\n    "Idempotency-Key": "customer-onboarding-1049"\n  },\n  body: JSON.stringify({\n    full_name: "Amina Wanjiku Kamau",\n    document_type: "NATIONAL_ID",\n    nationality: "KE"\n  })\n});`,
  py: `result = requests.post(\n    "https://api.orteyo.dev/api/v1/verifications/business",\n    headers={\n        "Authorization": "Bearer ort_test_…",\n        "Idempotency-Key": "business-check-8821"\n    },\n    json={\n        "company_name": "Savannah Logistics Ltd",\n        "registration_number": "PVT-2021-88412",\n        "country": "KE"\n    }\n)`,
  curl: `curl -X POST https://api.orteyo.dev/api/v1/verifications/business \\\n  -H "Authorization: Bearer ort_test_…" \\\n  -H "Idempotency-Key: business-check-8821" \\\n  -H "Content-Type: application/json" \\\n  -d '{"company_name":"Savannah Logistics Ltd","registration_number":"PVT-2021-88412","country":"KE"}'`,
};

export default function MarketingPage() {
  const [language, setLanguage] = useState<keyof typeof snippets>("js");

  return (
    <main className="min-h-screen overflow-hidden bg-[#FCFCFA] text-[#1a1d1a] selection:bg-[#d9f0df] selection:text-[#17281b]">
      <header className="ort-hero-header sticky top-0 z-40 border-b border-white/10 bg-[#141714] text-[#FCFCFA]">
        <div className="mx-auto flex h-[76px] max-w-[1320px] items-center justify-between px-5 sm:px-8">
          <OrteyoLogo />
          <nav className="hidden items-center gap-8 text-[13px] font-medium text-[#C0C8C0] lg:flex">
            <a className="transition hover:text-white" href="#product">Product</a>
            <a className="transition hover:text-white" href="#solutions">Solutions</a>
            <a className="transition hover:text-white" href="#developers">Developers</a>
            <a className="transition hover:text-white" href="/pricing">Pricing</a>
            <Link className="transition hover:text-white" href="/docs">Resources</Link>
          </nav>
          <div className="flex items-center gap-2 sm:gap-4"><Menu position="bottom-end" shadow="md" width={210}><Menu.Target><ActionIcon className="lg:!hidden" variant="subtle" color="gray.1" size="lg" aria-label="Open navigation"><MenuIcon size={21}/></ActionIcon></Menu.Target><Menu.Dropdown>{[["Product","#product"],["Solutions","#solutions"],["Developers","#developers"],["Pricing","/pricing"],["Documentation","/docs"],["Log in","/auth/signin"]].map(([label,href])=><Menu.Item key={href} component={Link} href={href}>{label}</Menu.Item>)}</Menu.Dropdown></Menu>
            <Link href="/auth/signin" className="hidden px-2 py-2 text-[13px] font-medium text-[#C0C8C0] transition hover:text-white sm:inline-flex">Log in</Link>
            <Button component={Link} href="/auth/signup" className="ort-button-lime" radius="sm" rightSection={<ArrowUpRight size={15}/>}>Get started</Button>
          </div>
        </div>
      </header>

      <section className="ort-hero-drop" aria-labelledby="ort-hero-title">
        <div className="ort-hero-backdrop" aria-hidden="true">
          <svg className="ort-hero-mark" viewBox="0 0 32 32" fill="none">
            <path className="ort-hero-mark-outline" d="M16 6.5 25.5 12v8L16 25.5 6.5 20v-8L16 6.5Z" pathLength="1" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>
            <path className="ort-hero-mark-check" d="m11 15 3.5 3.5L21 12" pathLength="1" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <div className="ort-hero-surface bg-[#141714] text-[#FCFCFA]"><div className="mx-auto max-w-[1320px] px-5 sm:px-8 pt-14 pb-12 lg:pt-20 lg:pb-16">
          <div className="ort-hero-copy grid gap-8 lg:grid-cols-[1.45fr_1fr] lg:items-end">
            <div>
              <h1 id="ort-hero-title" className="max-w-[900px] text-[clamp(3.15rem,7.4vw,7rem)] font-medium leading-[0.98] tracking-[-0.07em]">
                <span className="ort-hero-title-line"><span>Know who is on</span></span>{" "}
                <span className="ort-hero-title-line"><span>the other side.</span></span>
              </h1></div>
            <div className="ort-hero-detail lg:pb-2"><p className="max-w-md text-lg leading-relaxed text-[#C0C8C0]">One infrastructure layer for verifying people, checking businesses and making informed decisions inside your product.</p><div className="mt-7 flex flex-wrap gap-3"><Button component={Link} href="/auth/signup" size="md" radius="sm" className="ort-button-lime" rightSection={<ArrowRight size={17}/>}>Get started</Button><Button component={Link} href="/docs" size="md" radius="sm" variant="outline" className="ort-button-inverse">Read the docs</Button></div></div>
          </div>
          <div className="ort-hero-workflow mt-12 overflow-hidden border-y border-white/20 text-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 px-6 py-4"><span className="text-sm font-medium">Verification lifecycle</span><span className="font-mono text-xs text-[#CFED83]">Illustrative workflow · sandbox</span></div>
            <div className="grid divide-y divide-white/15 md:grid-cols-3 md:divide-x md:divide-y-0">
              {[[FileCheck2,"01","Collect","Capture identity documents and the required customer information."],[ScanFace,"02","Evaluate","Evaluate authenticity, liveness and supported registry signals."],[Webhook,"03","Decide","Review results and return a signed event to your application."]].map(([Icon,num,label,desc])=>{const StepIcon=Icon as typeof FileCheck2;return <div key={String(num)} className="min-h-[190px] p-5 sm:p-8"><div className="flex items-center justify-between text-[#CFED83]"><span className="font-mono text-sm">{String(num)} / 03</span><StepIcon className="h-7 w-7" strokeWidth={1.5}/></div><h2 className="mt-7 text-3xl font-medium tracking-tight">{String(label)}</h2><p className="mt-3 max-w-[290px] text-sm leading-relaxed text-[#C0C8C0]">{String(desc)}</p></div>})}
            </div>
            <div className="flex flex-wrap justify-between gap-3 border-t border-white/15 px-6 py-4 font-mono text-xs text-[#C0C8C0]"><span>REST API / WEBHOOKS / MCP</span><span>Built around your verification flow</span></div>
          </div>
        </div></div>
      </section>

      <section className="border-b border-[#eeefe9] bg-white">
        <div className="mx-auto grid max-w-[1320px] gap-7 px-5 py-9 sm:px-8 md:grid-cols-[1.2fr_repeat(3,1fr)] md:items-center">
          <p className="max-w-[210px] text-sm leading-5 text-[#7d837c]">Everything your team needs to make a confident verification decision.</p>
          {[["01", "Identity checks", "Documents, face match, liveness"], ["02", "Business records", "Registry lookup and fresh cache"], ["03", "Developer tools", "REST API, webhooks, and MCP"]].map(([n, title, desc]) => <div key={n} className="flex gap-3"><span className="pt-0.5 text-xs font-semibold text-[#579168]">{n}</span><div><p className="text-[13px] font-semibold">{title}</p><p className="mt-1 text-sm text-[#81877f]">{desc}</p></div></div>)}
        </div>
      </section>

      <section id="product" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
          <div className="max-w-[760px]">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#146447]">One connected platform</p>
            <h2 className="mt-4 text-3xl font-medium leading-tight tracking-[-0.055em] sm:text-5xl">Identity and business verification.</h2>
            <p className="mt-5 max-w-[590px] text-[15px] leading-7 text-[#59625B]">Bring identity, business, and fraud signals together, then send the result wherever your team needs it.</p>
          </div>
          <div className="ort-feature-grid mt-14 grid md:grid-cols-3">
            {[
              { icon: FileCheck2, tint: "bg-[#e7f2e8] text-[#458454]", title: "Know the person", body: "Read identity documents, inspect authenticity, compare faces, and check for active liveness in one auditable flow.", link: "Identity verification", href: "/docs" },
              { icon: Building2, tint: "bg-[#f4eadb] text-[#9b7040]", title: "Know the business", body: "Match legal entities against supported registries and reuse fresh public facts with tenant-safe caching.", link: "Business verification", href: "/docs" },
              { icon: Zap, tint: "bg-[#e9e8f5] text-[#68619a]", title: "Move with confidence", body: "Use explainable risk signals, signed webhooks, and an audit trail to keep decisions moving through your product.", link: "Explore developer tools", href: "#developers" },
            ].map(({ icon: Icon, tint, title, body, link, href }) => <Paper key={title} component="article" radius={0} shadow="none" className="ort-feature group"><Icon size={28} strokeWidth={1.5} className="text-[#146447]"/><h3 className="mt-6 text-[20px] font-medium tracking-[-0.035em]">{title}</h3><p className="mt-3 min-h-[76px] text-[13px] leading-6 text-[#59625B]">{body}</p><Link href={href} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#3e794d]">{link}<ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" /></Link></Paper>)}
          </div>
        </div>
      </section>

      <section id="solutions" className="bg-[#F4F5F2] py-20 sm:py-28">
        <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20">
          <div className="order-2 rounded-lg border border-[#e4e7de] bg-white p-5 sm:p-7 lg:order-1">
            <div className="flex items-center justify-between border-b border-[#eef0e9] pb-4"><div><p className="text-[13px] font-semibold">Verification activity · example</p><p className="mt-1 text-sm text-[#838a81]">A single timeline for every check</p></div><span className="rounded-md bg-[#f0f5ee] px-3 py-1.5 text-xs font-medium text-[#56805c]">Sample events</span></div>
            <div className="mt-2">
              {[[FileCheck2, "Identity document received", "Individual · IDV-2048", "09:42", "Complete"], [ScanFace, "Liveness and face match", "Individual · IDV-2048", "09:43", "Sample match"], [Building2, "Company record confirmed", "Business · KYB-0731", "10:08", "Verified"], [Webhook, "Decision sent to your app", "verification.completed", "10:08", "Delivered"]].map(([Icon, title, meta, time, status]: any, i) => <div key={title} className="flex items-center gap-3 border-b border-[#f0f1ec] py-4 last:border-0"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${i === 3 ? "bg-[#f2f0f8] text-[#79709d]" : "bg-[#eff5ee] text-[#51845b]"}`}><Icon className="h-4 w-4" /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{title}</p><p className="mt-1 truncate text-xs text-[#858b82]">{meta}</p></div><div className="text-right"><p className="text-xs font-medium text-[#478354]">{status}</p><p className="mt-1 text-xs text-[#92978f]">{time}</p></div></div>)}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-[#f5f7f2] px-4 py-3 text-xs text-[#737a71]"><span>All events are timestamped and auditable</span><ArrowDownRight className="h-4 w-4 text-[#5c8a62]" /></div>
          </div>
          <div className="order-1 lg:order-2">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#146447]">For operations teams</p>
            <h2 className="mt-4 max-w-[540px] text-3xl font-medium leading-[1.08] tracking-[-0.055em] sm:text-[46px]">Review every verification in one place.</h2>
            <p className="mt-5 max-w-[510px] text-[14px] leading-7 text-[#697168]">Bring each signal into one reviewable journey. Your team can see what was checked, what passed, and what needs another look.</p>
            <ul className="mt-7 space-y-3.5 text-[13px] text-[#50584f]">
              {["Keep OCR and authenticity results distinct", "Route edge cases to a manual review queue", "Apply your own retention and access policies"].map((line) => <li key={line} className="flex items-center gap-3"><span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#e4efe3] text-[#4d8857]"><Check className="h-3 w-3" /></span>{line}</li>)}
            </ul>
            <Link href="/docs" className="mt-8 inline-flex items-center gap-2 text-[13px] font-semibold text-[#3d784b]">See how Orteyo works <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      <section id="developers" className="bg-white py-20 sm:py-28">
        <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#146447]">For product teams</p>
            <h2 className="mt-4 max-w-[510px] text-3xl font-medium leading-[1.08] tracking-[-0.055em] sm:text-[46px]">Integrate with the verification API.</h2>
            <p className="mt-5 max-w-[480px] text-[14px] leading-7 text-[#697168]">Start in the sandbox, integrate with a versioned API, and receive signed events as each verification moves forward.</p>
            <div className="mt-7 grid max-w-[460px] grid-cols-2 gap-x-5 gap-y-4 text-sm text-[#535b52]">{[[Code2, "Versioned REST API"], [LockKeyhole, "Scoped API keys"], [Webhook, "Signed webhooks"], [Plug, "MCP-ready tools"]].map(([Icon, label]: any) => <div key={label} className="flex items-center gap-2.5"><Icon className="h-4 w-4 text-[#5b9065]" />{label}</div>)}</div>
            <Link href="/docs" className="mt-8 inline-flex items-center gap-2 text-[13px] font-semibold text-[#3d784b]">Read the API docs <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="overflow-hidden rounded-lg bg-[#1c211d] ">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-6"><div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-md bg-[#e1a19a]"/><span className="h-2.5 w-2.5 rounded-md bg-[#e4c27c]"/><span className="h-2.5 w-2.5 rounded-md bg-[#88bd8a]"/><span className="ml-3 text-sm text-white/45">Create a verification</span></div><SegmentedControl size="xs" aria-label="Code language" value={language} onChange={(value)=>setLanguage(value as keyof typeof snippets)} data={[{label:"JavaScript",value:"js"},{label:"Python",value:"py"},{label:"cURL",value:"curl"}]} className="ort-code-tabs"/></div>
            <div className="overflow-x-auto p-5 sm:p-7"><pre className="min-h-[265px] text-sm leading-[1.9] text-[#e0e7dc] sm:text-sm"><code>{snippets[language]}</code></pre></div>
            <div className="flex items-center justify-between border-t border-white/10 px-5 py-3.5 text-xs text-white/50 sm:px-6"><span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-md bg-[#88bd8a]"/>Test mode · No live credentials required</span><span>REST API v1</span></div>
          </div>
        </div>
      </section>

      <section className="bg-[#eef2e9] py-16 sm:py-20">
        <div className="mx-auto grid max-w-[1320px] items-center gap-8 px-5 sm:px-8 md:grid-cols-[1.2fr_repeat(3,1fr)]">
          <div><p className="text-sm font-semibold uppercase tracking-[0.15em] text-[#598262]">Made for modern teams</p><h2 className="mt-3 max-w-[330px] text-2xl font-medium leading-tight tracking-[-0.045em]">Trust is a product feature.</h2></div>
          {[["Private by design", "Tenant-safe data boundaries"], ["Clear decisions", "Explainable results and audit trails"], ["Built to integrate", "APIs, flows, and AI tools"]].map(([title, desc]) => <div key={title} className="border-l border-[#d9e1d4] pl-5"><p className="text-[13px] font-semibold">{title}</p><p className="mt-1.5 text-sm leading-5 text-[#717a6f]">{desc}</p></div>)}
        </div>
      </section>

      <PricingSection />

      <section className="bg-[#FCFCFA] py-20 sm:py-24">
        <div className="mx-auto grid max-w-[1120px] gap-10 px-5 sm:px-8 lg:grid-cols-[0.75fr_1.25fr]">
          <div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#146447]">Good to know</p><h2 className="mt-4 text-3xl font-medium tracking-[-0.055em] sm:text-[42px]">A few common questions.</h2><p className="mt-4 max-w-[300px] text-[13px] leading-6 text-[#59625B]">Can’t find what you’re looking for? Our docs are a good place to start.</p><Link href="/docs" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#3d784b]">Visit documentation <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          <Accordion defaultValue={faqs[0].q} variant="default" chevron={<ChevronDown size={17}/>} className="ort-faq">{faqs.map(faq=><Accordion.Item key={faq.q} value={faq.q}><Accordion.Control>{faq.q}</Accordion.Control><Accordion.Panel>{faq.a}</Accordion.Panel></Accordion.Item>)}</Accordion>
        </div>
      </section>

      <section className="bg-white px-5 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-8 overflow-hidden rounded-[32px] bg-[#eaf1e6] p-7 sm:p-12 md:flex-row md:items-center">
          <div className="max-w-[610px]"><p className="text-sm font-semibold uppercase tracking-[0.15em] text-[#568361]">A better place to begin</p><h2 className="mt-3 text-3xl font-medium leading-tight tracking-[-0.055em] sm:text-[44px]">Start building with Orteyo.</h2><p className="mt-3 text-[13px] leading-6 text-[#687367]">Set up your workspace, create test keys, and see how Orteyo fits your verification flow.</p></div>
          <div className="flex shrink-0 flex-wrap gap-3"><Button component={Link} href="/auth/signup" color="dark" size="md" rightSection={<ArrowRight size={16}/>}>Create your workspace</Button><Button component={Link} href="/docs" variant="default" size="md">Explore docs</Button></div>
        </div>
      </section>

      <footer className="ort-footer">
        <div className="ort-footer-inner">
          <div className="ort-footer-grid">
            <div className="ort-footer-brand"><OrteyoLogo/><p>Infrastructure for identity and business verification.</p><Button component={Link} href="/auth/signup" variant="outline" className="ort-button-inverse" rightSection={<ArrowUpRight size={15}/>}>Create a workspace</Button></div>
            {[
              {title:"Product",links:[["Identity verification","/#product"],["Business verification","/#product"],["Verification workflows","/#solutions"],["Pricing","/pricing"]]},
              {title:"Developers",links:[["Documentation","/docs"],["REST API","/#developers"],["Webhooks and MCP","/#developers"]]},
              {title:"Account",links:[["Log in","/auth/signin"],["Get started","/auth/signup"]]},
            ].map(group=><nav key={group.title} aria-label={group.title}><h3>{group.title}</h3>{group.links.map(([label,href])=><Link key={label} href={href}>{label}</Link>)}</nav>)}
          </div>
          <div className="ort-footer-bottom"><span>© {new Date().getFullYear()} Orteyo Infrastructure</span><Link href="/docs">Developer documentation <ArrowUpRight size={14}/></Link></div>
        </div>
      </footer>
    </main>
  );
}
