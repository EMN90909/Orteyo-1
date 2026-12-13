"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDownRight,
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

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#171a17] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#303630] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#51a66c] focus-visible:ring-offset-2";
const quietButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[#d9ddd6] bg-white px-6 py-3 text-sm font-medium text-[#202420] transition hover:border-[#9ba69a] hover:bg-[#f8f9f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#51a66c] focus-visible:ring-offset-2";

export default function MarketingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [language, setLanguage] = useState<keyof typeof snippets>("js");

  return (
    <main className="min-h-screen overflow-hidden bg-[#fbfbf8] text-[#1a1d1a] selection:bg-[#d9f0df] selection:text-[#17281b]">
      <header className="sticky top-0 z-40 border-b border-[#ebede8] bg-[#fbfbf8]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1320px] items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Orteyo home">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#e7f3e9] text-[#348550]">
              <ShieldCheck className="h-[19px] w-[19px]" strokeWidth={2.1} />
            </span>
            <span className="text-[19px] font-semibold tracking-[-0.055em]">Orteyo</span>
          </Link>
          <nav className="hidden items-center gap-8 text-[13px] font-medium text-[#5f665f] lg:flex">
            <a className="transition hover:text-[#161a16]" href="#product">Product</a>
            <a className="transition hover:text-[#161a16]" href="#solutions">Solutions</a>
            <a className="transition hover:text-[#161a16]" href="#developers">Developers</a>
            <a className="transition hover:text-[#161a16]" href="#pricing">Pricing</a>
            <Link className="transition hover:text-[#161a16]" href="/docs">Resources</Link>
          </nav>
          <div className="flex items-center gap-2 sm:gap-4">
            <Link href="/auth/signin" className="hidden px-2 py-2 text-[13px] font-medium text-[#4e554e] transition hover:text-black sm:inline-flex">Log in</Link>
            <Link href="/auth/signup" className="rounded-full bg-[#171a17] px-4 py-2.5 text-[12px] font-medium text-white transition hover:bg-[#303630] sm:px-5 sm:text-[13px]">Get started <span className="ml-1">↗</span></Link>
          </div>
        </div>
      </header>

      <section className="relative bg-[#f4f5ef]">
        <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.92fr_1.08fr] lg:gap-14 lg:py-[104px]">
          <div className="relative z-10 max-w-[590px]">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#dce7da] bg-white/75 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4a7052]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ca56a]" />
              Identity and business verification
            </div>
            <h1 className="max-w-[650px] text-[clamp(3.15rem,6.2vw,5.55rem)] font-medium leading-[0.99] tracking-[-0.075em] text-[#171a17]">
              Know who&apos;s behind every account.
            </h1>
            <p className="mt-6 max-w-[510px] text-[16px] leading-7 text-[#626961] sm:text-[18px] sm:leading-[1.7]">
              Verify people and businesses with one thoughtful platform for identity checks, company records, and fraud signals.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/auth/signup" className={buttonClass}>Get started <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/docs" className={quietButtonClass}>Explore the platform</Link>
            </div>
            <div className="mt-7 flex items-center gap-3 text-[12px] text-[#687068]">
              <div className="flex -space-x-2">
                {["bg-[#c7ddca]", "bg-[#e9d7bd]", "bg-[#d7d9ed]", "bg-[#e4c9c5]"].map((tone, i) => <span key={tone} className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#f4f5ef] ${tone} text-[9px] font-semibold text-[#485448]`}>{["ID", "KY", "AI", "API"][i]}</span>)}
              </div>
              <span>One clear view from submission to decision</span>
            </div>
          </div>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }} className="relative mx-auto w-full max-w-[650px] lg:ml-auto">
            <div className="absolute -right-9 -top-10 h-44 w-44 rounded-full bg-[#dbead8] blur-3xl" />
            <div className="absolute -bottom-10 -left-8 h-48 w-48 rounded-full bg-[#eee4d2] blur-3xl" />
            <div className="relative rounded-[24px] border border-[#e5e8e0] bg-white p-4 shadow-[0_28px_80px_-38px_rgba(34,47,34,0.3)] sm:p-6">
              <div className="flex items-center justify-between border-b border-[#eff0eb] pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef6ef] text-[#388353]"><Fingerprint className="h-5 w-5" /></div>
                  <div><p className="text-[13px] font-semibold">Verification overview</p><p className="mt-0.5 text-[11px] text-[#858b83]">IDV-2048 · just now</p></div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#edf7ef] px-3 py-1.5 text-[10px] font-semibold text-[#37804d]"><span className="h-1.5 w-1.5 rounded-full bg-[#4ca56a]" /> Complete</span>
              </div>
              <div className="grid gap-4 py-5 sm:grid-cols-[1fr_0.78fr]">
                <div className="rounded-2xl bg-[#f7f8f4] p-4 sm:p-5">
                  <div className="flex items-start justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#828981]">Identity check</p><p className="mt-2 text-[16px] font-semibold tracking-tight">Amina Wanjiku</p><p className="mt-1 text-[11px] text-[#7d847c]">National ID · Kenya</p></div><span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#398250]"><BadgeCheck className="h-[18px] w-[18px]" /></span></div>
                  <div className="mt-5 space-y-3">
                    {[["Document authenticity", "Passed"], ["Face match", "98%"], ["Active liveness", "Passed"]].map(([label, value]) => <div key={label} className="flex items-center justify-between border-t border-[#e9ece5] pt-3 text-[11px]"><span className="text-[#70776f]">{label}</span><span className="flex items-center gap-1.5 font-medium text-[#388353]"><Check className="h-3.5 w-3.5" />{value}</span></div>)}
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <div className="flex-1 rounded-2xl bg-[#202720] p-4 text-white sm:p-5">
                    <div className="flex items-center justify-between"><span className="text-[10px] font-medium text-white/60">Risk assessment</span><ShieldCheck className="h-4 w-4 text-[#9ed6a9]" /></div>
                    <p className="mt-4 text-[34px] font-medium leading-none tracking-[-0.06em]">Low</p>
                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full w-[14%] rounded-full bg-[#93d39e]" /></div>
                    <p className="mt-2 text-[10px] text-white/55">Risk score <span className="float-right text-white/85">0.05 / 1.00</span></p>
                  </div>
                  <div className="rounded-2xl border border-[#e8ebe4] p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-[#388353]"><Building2 className="h-4 w-4" /><span className="text-[10px] font-semibold uppercase tracking-[0.1em]">Business record</span></div>
                    <p className="mt-3 text-[12px] font-semibold">Savannah Logistics Ltd</p>
                    <p className="mt-1 text-[10px] text-[#81877f]">Registry match · Kenya</p>
                    <div className="mt-3 flex items-center gap-1.5 text-[10px] font-medium text-[#388353]"><Database className="h-3.5 w-3.5" /> Fresh result from cache</div>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#edf0e9] px-4 py-3 text-[10px] text-[#70786f]"><span className="flex items-center gap-2"><LockKeyhole className="h-3.5 w-3.5 text-[#698c6f]" />Encrypted and access controlled</span><span className="font-mono">Webhook delivered · 142 ms</span></div>
            </div>
            <div className="absolute -bottom-6 right-5 hidden rounded-2xl border border-[#e7e9e2] bg-white px-4 py-3 shadow-lg sm:block"><div className="flex items-center gap-2 text-[11px] font-medium"><CircleCheck className="h-4 w-4 text-[#4ca56a]" />Ready for your next step</div></div>
          </motion.div>
        </div>
      </section>

      <section className="border-b border-[#eeefe9] bg-white">
        <div className="mx-auto grid max-w-[1320px] gap-7 px-5 py-9 sm:px-8 md:grid-cols-[1.2fr_repeat(3,1fr)] md:items-center">
          <p className="max-w-[210px] text-[12px] leading-5 text-[#7d837c]">Everything your team needs to make a confident verification decision.</p>
          {[["01", "Identity checks", "Documents, face match, liveness"], ["02", "Business records", "Registry lookup and fresh cache"], ["03", "Developer tools", "REST API, webhooks, and MCP"]].map(([n, title, desc]) => <div key={n} className="flex gap-3"><span className="pt-0.5 text-[10px] font-semibold text-[#579168]">{n}</span><div><p className="text-[13px] font-semibold">{title}</p><p className="mt-1 text-[11px] text-[#81877f]">{desc}</p></div></div>)}
        </div>
      </section>

      <section id="product" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
          <div className="mx-auto max-w-[660px] text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#578764]">One connected platform</p>
            <h2 className="mt-4 text-3xl font-medium leading-tight tracking-[-0.055em] sm:text-5xl">A clearer way to build trust into every flow.</h2>
            <p className="mx-auto mt-5 max-w-[530px] text-[15px] leading-7 text-[#70776f]">Bring identity, business, and fraud signals together, then send the result wherever your team needs it.</p>
          </div>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {[
              { icon: FileCheck2, tint: "bg-[#e7f2e8] text-[#458454]", title: "Know the person", body: "Read identity documents, inspect authenticity, compare faces, and check for active liveness in one auditable flow.", link: "Identity verification", href: "/docs" },
              { icon: Building2, tint: "bg-[#f4eadb] text-[#9b7040]", title: "Know the business", body: "Match legal entities against supported registries and reuse fresh public facts with tenant-safe caching.", link: "Business verification", href: "/docs" },
              { icon: Zap, tint: "bg-[#e9e8f5] text-[#68619a]", title: "Move with confidence", body: "Use explainable risk signals, signed webhooks, and an audit trail to keep decisions moving through your product.", link: "Explore developer tools", href: "#developers" },
            ].map(({ icon: Icon, tint, title, body, link, href }) => <article key={title} className="group rounded-[22px] border border-[#e9ebe5] bg-[#fbfcf9] p-6 transition hover:-translate-y-1 hover:border-[#d7dfd3] hover:shadow-[0_20px_50px_-38px_rgba(30,52,32,.35)] sm:p-8"><span className={`flex h-11 w-11 items-center justify-center rounded-[14px] ${tint}`}><Icon className="h-5 w-5" /></span><h3 className="mt-6 text-[20px] font-medium tracking-[-0.035em]">{title}</h3><p className="mt-3 min-h-[76px] text-[13px] leading-6 text-[#70776f]">{body}</p><Link href={href} className="mt-5 inline-flex items-center gap-2 text-[12px] font-semibold text-[#3e794d]">{link}<ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" /></Link></article>)}
          </div>
        </div>
      </section>

      <section id="solutions" className="bg-[#f4f5ef] py-20 sm:py-28">
        <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20">
          <div className="order-2 rounded-[24px] border border-[#e4e7de] bg-white p-5 shadow-[0_24px_70px_-48px_rgba(30,45,30,.4)] sm:p-7 lg:order-1">
            <div className="flex items-center justify-between border-b border-[#eef0e9] pb-4"><div><p className="text-[13px] font-semibold">Verification activity</p><p className="mt-1 text-[11px] text-[#838a81]">A single timeline for every check</p></div><span className="rounded-full bg-[#f0f5ee] px-3 py-1.5 text-[10px] font-medium text-[#56805c]">This week</span></div>
            <div className="mt-2">
              {[[FileCheck2, "Identity document received", "Individual · IDV-2048", "09:42", "Complete"], [ScanFace, "Liveness and face match", "Individual · IDV-2048", "09:43", "98% match"], [Building2, "Company record confirmed", "Business · KYB-0731", "10:08", "Verified"], [Webhook, "Decision sent to your app", "verification.completed", "10:08", "Delivered"]].map(([Icon, title, meta, time, status]: any, i) => <div key={title} className="flex items-center gap-3 border-b border-[#f0f1ec] py-4 last:border-0"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${i === 3 ? "bg-[#f2f0f8] text-[#79709d]" : "bg-[#eff5ee] text-[#51845b]"}`}><Icon className="h-4 w-4" /></span><div className="min-w-0 flex-1"><p className="truncate text-[12px] font-medium">{title}</p><p className="mt-1 truncate text-[10px] text-[#858b82]">{meta}</p></div><div className="text-right"><p className="text-[10px] font-medium text-[#478354]">{status}</p><p className="mt-1 text-[10px] text-[#92978f]">{time}</p></div></div>)}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-[#f5f7f2] px-4 py-3 text-[10px] text-[#737a71]"><span>All events are timestamped and auditable</span><ArrowDownRight className="h-4 w-4 text-[#5c8a62]" /></div>
          </div>
          <div className="order-1 lg:order-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#578764]">For operations teams</p>
            <h2 className="mt-4 max-w-[540px] text-3xl font-medium leading-[1.08] tracking-[-0.055em] sm:text-[46px]">The full picture, without the busywork.</h2>
            <p className="mt-5 max-w-[510px] text-[14px] leading-7 text-[#697168]">Bring each signal into one reviewable journey. Your team can see what was checked, what passed, and what needs another look.</p>
            <ul className="mt-7 space-y-3.5 text-[13px] text-[#50584f]">
              {["Keep OCR and authenticity results distinct", "Route edge cases to a manual review queue", "Apply your own retention and access policies"].map((line) => <li key={line} className="flex items-center gap-3"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e4efe3] text-[#4d8857]"><Check className="h-3 w-3" /></span>{line}</li>)}
            </ul>
            <Link href="/docs" className="mt-8 inline-flex items-center gap-2 text-[13px] font-semibold text-[#3d784b]">See how Orteyo works <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      <section id="developers" className="bg-white py-20 sm:py-28">
        <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#578764]">For product teams</p>
            <h2 className="mt-4 max-w-[510px] text-3xl font-medium leading-[1.08] tracking-[-0.055em] sm:text-[46px]">A few lines of code. A decision you can trust.</h2>
            <p className="mt-5 max-w-[480px] text-[14px] leading-7 text-[#697168]">Start in the sandbox, integrate with a versioned API, and receive signed events as each verification moves forward.</p>
            <div className="mt-7 grid max-w-[460px] grid-cols-2 gap-x-5 gap-y-4 text-[12px] text-[#535b52]">{[[Code2, "Versioned REST API"], [LockKeyhole, "Scoped API keys"], [Webhook, "Signed webhooks"], [Sparkles, "MCP-ready tools"]].map(([Icon, label]: any) => <div key={label} className="flex items-center gap-2.5"><Icon className="h-4 w-4 text-[#5b9065]" />{label}</div>)}</div>
            <Link href="/docs" className="mt-8 inline-flex items-center gap-2 text-[13px] font-semibold text-[#3d784b]">Read the API docs <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="overflow-hidden rounded-[22px] bg-[#1c211d] shadow-[0_28px_70px_-38px_rgba(22,34,23,.45)]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-6"><div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#e1a19a]"/><span className="h-2.5 w-2.5 rounded-full bg-[#e4c27c]"/><span className="h-2.5 w-2.5 rounded-full bg-[#88bd8a]"/><span className="ml-3 text-[11px] text-white/45">Create a verification</span></div><div className="flex gap-1 rounded-full bg-white/[0.08] p-1">{([["js", "JavaScript"], ["py", "Python"], ["curl", "cURL"]] as const).map(([key, label]) => <button key={key} onClick={() => setLanguage(key)} className={`rounded-full px-3 py-1.5 text-[10px] transition ${language === key ? "bg-white text-[#242924]" : "text-white/55 hover:text-white"}`}>{label}</button>)}</div></div>
            <div className="overflow-x-auto p-5 sm:p-7"><pre className="min-h-[265px] text-[11px] leading-[1.9] text-[#e0e7dc] sm:text-[12px]"><code>{snippets[language]}</code></pre></div>
            <div className="flex items-center justify-between border-t border-white/10 px-5 py-3.5 text-[10px] text-white/50 sm:px-6"><span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#88bd8a]"/>Test mode · No live credentials required</span><span>REST API v1</span></div>
          </div>
        </div>
      </section>

      <section className="bg-[#eef2e9] py-16 sm:py-20">
        <div className="mx-auto grid max-w-[1320px] items-center gap-8 px-5 sm:px-8 md:grid-cols-[1.2fr_repeat(3,1fr)]">
          <div><p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#598262]">Made for modern teams</p><h2 className="mt-3 max-w-[330px] text-2xl font-medium leading-tight tracking-[-0.045em]">Trust is a product feature.</h2></div>
          {[["Private by design", "Tenant-safe data boundaries"], ["Clear decisions", "Explainable results and audit trails"], ["Built to integrate", "APIs, flows, and AI tools"]].map(([title, desc]) => <div key={title} className="border-l border-[#d9e1d4] pl-5"><p className="text-[13px] font-semibold">{title}</p><p className="mt-1.5 text-[11px] leading-5 text-[#717a6f]">{desc}</p></div>)}
        </div>
      </section>

      <section id="pricing" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
          <div className="mx-auto max-w-[640px] text-center"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#578764]">Straightforward pricing</p><h2 className="mt-4 text-3xl font-medium tracking-[-0.055em] sm:text-5xl">Start small. Scale with confidence.</h2><p className="mt-4 text-[14px] leading-6 text-[#70776f]">Build and test for free, then choose the verification model that fits your business.</p></div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              { name: "Sandbox", price: "$0", suffix: "free forever", text: "Build and test your verification flows.", features: ["Unlimited test API keys", "Visual flow builder", "Webhook testing and replay", "MCP server access"], cta: "Start for free" },
              { name: "Growth", price: "$1.50", suffix: "per individual check", text: "Production verification with flexible billing controls.", features: ["Document OCR and authenticity", "Liveness and face matching", "Business registry caching", "Pass-through and markup billing"], cta: "Get started", featured: true },
              { name: "Enterprise", price: "Let’s talk", suffix: "custom volume", text: "Infrastructure shaped around your requirements.", features: ["Dedicated storage options", "Custom retention policies", "Multi-region webhook delivery", "Priority engineering support"], cta: "Contact our team" },
            ].map((tier) => <article key={tier.name} className={`flex flex-col rounded-[22px] border p-6 sm:p-8 ${tier.featured ? "border-[#202620] bg-[#202620] text-white shadow-[0_22px_55px_-34px_rgba(22,34,23,.55)]" : "border-[#e7eae3] bg-[#fcfcfa]"}`}><p className={`text-[12px] font-medium ${tier.featured ? "text-white/65" : "text-[#757c73]"}`}>{tier.name}</p><div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="text-[35px] font-medium tracking-[-0.065em]">{tier.price}</span><span className={`text-[11px] ${tier.featured ? "text-white/55" : "text-[#838980]"}`}>{tier.suffix}</span></div><p className={`mt-3 min-h-10 text-[12px] leading-5 ${tier.featured ? "text-white/65" : "text-[#727970]"}`}>{tier.text}</p><ul className="mt-6 flex-1 space-y-3 border-t border-current/10 pt-5">{tier.features.map((feature) => <li key={feature} className={`flex items-center gap-2.5 text-[11px] ${tier.featured ? "text-white/85" : "text-[#50584f]"}`}><Check className={`h-3.5 w-3.5 shrink-0 ${tier.featured ? "text-[#a6d6a9]" : "text-[#589365]"}`} />{feature}</li>)}</ul><Link href="/auth/signup" className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-[12px] font-medium transition ${tier.featured ? "bg-white text-[#202620] hover:bg-[#e9f1e8]" : "bg-[#202620] text-white hover:bg-[#3b443b]"}`}>{tier.cta}<ArrowRight className="h-3.5 w-3.5" /></Link></article>)}
          </div>
        </div>
      </section>

      <section className="bg-[#fbfbf8] py-20 sm:py-24">
        <div className="mx-auto grid max-w-[1120px] gap-10 px-5 sm:px-8 lg:grid-cols-[0.75fr_1.25fr]">
          <div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#578764]">Good to know</p><h2 className="mt-4 text-3xl font-medium tracking-[-0.055em] sm:text-[42px]">A few common questions.</h2><p className="mt-4 max-w-[300px] text-[13px] leading-6 text-[#70776f]">Can’t find what you’re looking for? Our docs are a good place to start.</p><Link href="/docs" className="mt-5 inline-flex items-center gap-2 text-[12px] font-semibold text-[#3d784b]">Visit documentation <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          <div className="divide-y divide-[#e7eae3] border-y border-[#e7eae3]">{faqs.map((faq, i) => <div key={faq.q} className="py-1"><button onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i} className="flex w-full items-center justify-between gap-5 py-5 text-left text-[13px] font-medium"><span>{faq.q}</span><ChevronDown className={`h-4 w-4 shrink-0 text-[#7d857a] transition-transform ${openFaq === i ? "rotate-180" : ""}`} /></button>{openFaq === i && <p className="max-w-[650px] pb-5 pr-8 text-[12px] leading-6 text-[#70776f]">{faq.a}</p>}</div>)}</div>
        </div>
      </section>

      <section className="bg-white px-5 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-8 overflow-hidden rounded-[26px] bg-[#eaf1e6] p-7 sm:p-12 md:flex-row md:items-center">
          <div className="max-w-[610px]"><p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#568361]">A better place to begin</p><h2 className="mt-3 text-3xl font-medium leading-tight tracking-[-0.055em] sm:text-[44px]">Make the next decision a confident one.</h2><p className="mt-3 text-[13px] leading-6 text-[#687367]">Set up your workspace, create test keys, and see how Orteyo fits your verification flow.</p></div>
          <div className="flex shrink-0 flex-wrap gap-3"><Link href="/auth/signup" className={buttonClass}>Create your workspace <ArrowRight className="h-4 w-4" /></Link><Link href="/docs" className={quietButtonClass}>Explore docs</Link></div>
        </div>
      </section>

      <footer className="bg-[#191d19] text-white">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-8 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div><Link href="/" className="inline-flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white/10 text-[#a8d7ad]"><ShieldCheck className="h-[19px] w-[19px]" /></span><span className="text-[18px] font-semibold tracking-[-0.055em]">Orteyo</span></Link><p className="mt-3 text-[11px] text-white/45">Identity and business verification, made clear.</p></div>
          <nav className="flex flex-wrap gap-x-6 gap-y-3 text-[11px] text-white/60"><Link className="transition hover:text-white" href="/docs">Documentation</Link><Link className="transition hover:text-white" href="/auth/signin">Log in</Link><Link className="transition hover:text-white" href="/auth/signup">Get started</Link><a className="transition hover:text-white" href="#product">Product</a></nav>
          <p className="text-[10px] text-white/35">© {new Date().getFullYear()} Orteyo Infrastructure</p>
        </div>
      </footer>
    </main>
  );
}
