"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Bot, Check, Copy, KeyRound, Webhook } from "lucide-react";
import { OrteyoLogo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const ENDPOINTS = [
  {
    method: "POST",
    path: "/api/v1/verifications/individual",
    title: "Create Individual Verification",
    desc: "Submit an individual identity verification with document OCR, authenticity checks, face matching, and liveness.",
    curl: `curl -X POST http://localhost:3000/api/v1/verifications/individual \\
  -H "Authorization: Bearer ort_test_your_key" \\
  -H "Idempotency-Key: ind_001" \\
  -H "Content-Type: application/json" \\
  -d '{"full_name":"Amina Wanjiku Kamau","document_type":"NATIONAL_ID","nationality":"KE","selfie_capture_method":"LIVE_CAMERA","liveness_challenge_passed":true}'`,
    js: `const res = await fetch("/api/v1/verifications/individual", {
  method: "POST",
  headers: {
    Authorization: "Bearer ort_test_your_key",
    "Idempotency-Key": "ind_001",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    full_name: "Amina Wanjiku Kamau",
    document_type: "NATIONAL_ID",
    nationality: "KE",
    selfie_capture_method: "LIVE_CAMERA",
    liveness_challenge_passed: true,
  }),
});`,
    py: `import requests

r = requests.post(
    "http://localhost:3000/api/v1/verifications/individual",
    headers={"Authorization": "Bearer ort_test_your_key", "Idempotency-Key": "ind_001"},
    json={
        "full_name": "Amina Wanjiku Kamau",
        "document_type": "NATIONAL_ID",
        "nationality": "KE",
        "selfie_capture_method": "LIVE_CAMERA",
        "liveness_challenge_passed": True,
    },
)`,
  },
  {
    method: "POST",
    path: "/api/v1/verifications/business",
    title: "Create Business Verification (with Smart Cache)",
    desc: "Verify a company registration. Returns cached public registry facts if a fresh entry exists.",
    curl: `curl -X POST http://localhost:3000/api/v1/verifications/business \\
  -H "Authorization: Bearer ort_test_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{"company_name":"Savannah Logistics Ltd","registration_number":"PVT-2021-88412","country":"KE"}'`,
    js: `const res = await fetch("/api/v1/verifications/business", {
  method: "POST",
  headers: {
    Authorization: "Bearer ort_test_your_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    company_name: "Savannah Logistics Ltd",
    registration_number: "PVT-2021-88412",
    country: "KE",
  }),
});`,
    py: `r = requests.post(
    "http://localhost:3000/api/v1/verifications/business",
    headers={"Authorization": "Bearer ort_test_your_key"},
    json={"company_name": "Savannah Logistics Ltd", "registration_number": "PVT-2021-88412", "country": "KE"},
)`,
  },
  {
    method: "GET",
    path: "/api/v1/verifications/:id",
    title: "Retrieve Verification",
    desc: "Fetch verification status, risk indicators, and individual check results.",
    curl: `curl http://localhost:3000/api/v1/verifications/ver_12345 \\
  -H "Authorization: Bearer ort_test_your_key"`,
    js: `const res = await fetch("/api/v1/verifications/ver_12345", {
  headers: { Authorization: "Bearer ort_test_your_key" },
});`,
    py: `r = requests.get("http://localhost:3000/api/v1/verifications/ver_12345", headers={"Authorization": "Bearer ort_test_your_key"})`,
  },
  {
    method: "GET",
    path: "/api/v1/usage",
    title: "Get Organization Usage",
    desc: "Retrieve API call counts, total verifications, and business cache hit metrics scoped to the key's environment.",
    curl: `curl http://localhost:3000/api/v1/usage -H "Authorization: Bearer ort_test_your_key"`,
    js: `const res = await fetch("/api/v1/usage", { headers: { Authorization: "Bearer ort_test_your_key" } });`,
    py: `r = requests.get("http://localhost:3000/api/v1/usage", headers={"Authorization": "Bearer ort_test_your_key"})`,
  },
  {
    method: "DELETE",
    path: "/api/v1/verifications/:id",
    title: "Delete Verification",
    desc: "Delete a verification record and associated encrypted documents within the key's environment.",
    curl: `curl -X DELETE http://localhost:3000/api/v1/verifications/ver_12345 -H "Authorization: Bearer ort_test_your_key"`,
    js: `const res = await fetch("/api/v1/verifications/ver_12345", { method: "DELETE", headers: { Authorization: "Bearer ort_test_your_key" } });`,
    py: `r = requests.delete("http://localhost:3000/api/v1/verifications/ver_12345", headers={"Authorization": "Bearer ort_test_your_key"})`,
  },
  {
    method: "GET",
    path: "/api/v1/individuals/:id",
    title: "Retrieve Individual Profile",
    desc: "Fetch an individual's extracted metadata and verification history.",
    curl: `curl http://localhost:3000/api/v1/individuals/ind_12345 -H "Authorization: Bearer ort_test_your_key"`,
    js: `const res = await fetch("/api/v1/individuals/ind_12345", { headers: { Authorization: "Bearer ort_test_your_key" } });`,
    py: `r = requests.get("http://localhost:3000/api/v1/individuals/ind_12345", headers={"Authorization": "Bearer ort_test_your_key"})`,
  },
  {
    method: "GET",
    path: "/api/v1/businesses/:id",
    title: "Retrieve Business Profile",
    desc: "Fetch a verified business entity and its corporate registry history.",
    curl: `curl http://localhost:3000/api/v1/businesses/biz_12345 -H "Authorization: Bearer ort_test_your_key"`,
    js: `const res = await fetch("/api/v1/businesses/biz_12345", { headers: { Authorization: "Bearer ort_test_your_key" } });`,
    py: `r = requests.get("http://localhost:3000/api/v1/businesses/biz_12345", headers={"Authorization": "Bearer ort_test_your_key"})`,
  },
  {
    method: "GET",
    path: "/api/v1/verification-flows",
    title: "List Verification Flows",
    desc: "List verification flows and latest step configurations for your organization.",
    curl: `curl http://localhost:3000/api/v1/verification-flows -H "Authorization: Bearer ort_test_your_key"`,
    js: `const res = await fetch("/api/v1/verification-flows", { headers: { Authorization: "Bearer ort_test_your_key" } });`,
    py: `r = requests.get("http://localhost:3000/api/v1/verification-flows", headers={"Authorization": "Bearer ort_test_your_key"})`,
  },
  {
    method: "POST",
    path: "/api/v1/verification-flows",
    title: "Create Verification Flow",
    desc: "Programmatically create a new verification flow in DRAFT status.",
    curl: `curl -X POST http://localhost:3000/api/v1/verification-flows -H "Authorization: Bearer ort_test_your_key" -H "Content-Type: application/json" -d '{"name":"Onboarding KYC","target_type":"INDIVIDUAL"}'`,
    js: `const res = await fetch("/api/v1/verification-flows", { method: "POST", headers: { Authorization: "Bearer ort_test_your_key", "Content-Type": "application/json" }, body: JSON.stringify({ name: "Onboarding KYC", target_type: "INDIVIDUAL" }) });`,
    py: `r = requests.post("http://localhost:3000/api/v1/verification-flows", headers={"Authorization": "Bearer ort_test_your_key"}, json={"name": "Onboarding KYC", "target_type": "INDIVIDUAL"})`,
  },
  {
    method: "POST",
    path: "/api/v1/webhooks",
    title: "Register Webhook Endpoint",
    desc: "Create a webhook endpoint subscribed to verification lifecycle events.",
    curl: `curl -X POST http://localhost:3000/api/v1/webhooks -H "Authorization: Bearer ort_test_your_key" -H "Content-Type: application/json" -d '{"url":"https://example.com/webhooks/orteyo","events":["verification.completed"]}'`,
    js: `const res = await fetch("/api/v1/webhooks", { method: "POST", headers: { Authorization: "Bearer ort_test_your_key", "Content-Type": "application/json" }, body: JSON.stringify({ url: "https://example.com/webhooks/orteyo", events: ["verification.completed"] }) });`,
    py: `r = requests.post("http://localhost:3000/api/v1/webhooks", headers={"Authorization": "Bearer ort_test_your_key"}, json={"url": "https://example.com/webhooks/orteyo", "events": ["verification.completed"]})`,
  },
];

export default function DocsPage() {
  const [lang, setLang] = useState<"curl" | "js" | "py">("js");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const copyCode = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  return (
    <div className="min-h-screen bg-[#fbfbf8] text-[#1a1d1a]">
      <header className="border-b border-[#e5e8e0] bg-[#fbfbf8]/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <OrteyoLogo href="/" />
            <Badge variant="default">API v2026-12-01</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                Home
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button size="sm">Dashboard</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-12">
        <div className="flex flex-col justify-between gap-4 border-b border-[#e5e8e0] pb-8 md:flex-row md:items-end">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#4a8f5a]">
              <BookOpen className="h-4 w-4" />
              Developer Reference
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              Orteyo REST API & MCP Documentation
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#70776f]">
              Authenticate using Bearer API keys (<code className="text-[#1a1d1a]">ort_test_</code>{" "}
              for development, <code className="text-[#1a1d1a]">ort_live_</code> for production).
              All POST endpoints support <code className="text-[#1a1d1a]">Idempotency-Key</code>.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] p-1">
            {(["js", "py", "curl"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  lang === l ? "bg-[#ffffff] text-[#1a1d1a]" : "text-[#70776f]"
                }`}
              >
                {l === "js" ? "JavaScript" : l === "py" ? "Python" : "cURL"}
              </button>
            ))}
          </div>
        </div>

        {/* Endpoints */}
        <section className="space-y-6">
          {ENDPOINTS.map((ep, idx) => (
            <div
              key={ep.path}
              className="rounded-xl border border-[#e5e8e0] bg-[#ffffff] overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e8e0] px-5 py-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <Badge variant={ep.method === "POST" ? "accent" : "success"}>
                      {ep.method}
                    </Badge>
                    <code className="font-mono text-sm text-[#1a1d1a]">{ep.path}</code>
                  </div>
                  <p className="mt-1.5 text-xs text-[#70776f]">{ep.desc}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => copyCode(ep[lang], idx)}
                >
                  {copiedIdx === idx ? (
                    <Check className="h-3.5 w-3.5 text-[#4ca56a]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedIdx === idx ? "Copied" : "Copy"}
                </Button>
              </div>
              <pre className="overflow-x-auto bg-[#fbfbf8] p-5 font-mono text-xs leading-relaxed text-[#1a1d1a]">
                <code>{ep[lang]}</code>
              </pre>
            </div>
          ))}
        </section>

        {/* Webhook Verification & MCP */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[#e5e8e0] bg-[#ffffff] p-6">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Webhook className="h-4 w-4 text-[#4a8f5a]" />
              Webhook Signature Verification
            </div>
            <p className="mt-2 text-xs text-[#70776f]">
              Every webhook request includes <code className="text-[#1a1d1a]">X-Orteyo-Signature</code>{" "}
              formatted as <code className="text-[#1a1d1a]">t=timestamp,v1=hmac_sha256</code>.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-lg border border-[#e5e8e0] bg-[#fbfbf8] p-4 font-mono text-[11px] text-[#1a1d1a]">
{`const sig = req.headers["x-orteyo-signature"];
const [tPart, v1Part] = sig.split(",");
const t = tPart.replace("t=", "");
const expected = crypto
  .createHmac("sha256", WEBHOOK_SECRET)
  .update(\`\${t}.\${rawBody}\`)
  .digest("hex");`}
            </pre>
          </div>

          <div className="rounded-xl border border-[#e5e8e0] bg-[#ffffff] p-6">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Bot className="h-4 w-4 text-[#756ca0]" />
              Claude & ChatGPT MCP Setup
            </div>
            <p className="mt-2 text-xs text-[#70776f]">
              Connect Claude Desktop via stdio (<code className="text-[#1a1d1a]">npm run mcp</code>)
              or point HTTP MCP clients to <code className="text-[#1a1d1a]">POST /api/mcp</code>.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-lg border border-[#e5e8e0] bg-[#fbfbf8] p-4 font-mono text-[11px] text-[#1a1d1a]">
{`{
  "mcpServers": {
    "orteyo": {
      "command": "npm",
      "args": ["run", "mcp"],
      "env": {
        "ORTEYO_API_KEY": "ort_test_your_key"
      }
    }
  }
}`}
            </pre>
          </div>
        </section>
      </main>
    </div>
  );
}
