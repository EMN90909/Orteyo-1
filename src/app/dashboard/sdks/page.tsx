"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Code2, Terminal } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Project = { id: string; name: string; slug: string; environments: { name: string; publicId: string }[] };

export default function SDKsPage() {
  const [project, setProject] = useState<Project | null>(null);
  const [copied, setCopied] = useState("");
  useEffect(() => { fetch("/api/projects").then((r) => r.json()).then((data) => setProject(data.projects?.find((p: Project) => p.id === data.activeProject?.id) ?? null)); }, []);
  const publicId = project?.environments?.[0]?.publicId ?? "YOUR_ORTEYO_PUBLIC_PROJECT_ID";
  const serverExample = `// Server-side integration (Node.js / Next.js route)
const response = await fetch("${"${ORTEYO_API_URL}"}/api/v1/verifications/individual", {
  method: "POST",
  headers: {
    "Authorization": \`Bearer \${process.env.ORTEYO_SECRET_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    full_name: "Amina Sample",
    document_type: "NATIONAL_ID",
  }),
});
const result = await response.json();`;
  const reactExample = `// React client: call your own server route so the Orteyo secret stays private
export async function startVerification() {
  const response = await fetch("/api/verification-session", { method: "POST" });
  if (!response.ok) throw new Error("Could not start verification");
  return response.json();
}`;
  const copy = async (key: string, value: string) => { await navigator.clipboard.writeText(value); setCopied(key); setTimeout(() => setCopied(""), 1500); };
  const Snippet = ({ id, value }: { id: string; value: string }) => <div className="relative"><pre className="overflow-x-auto rounded-xl border border-[#293142] bg-[#090b10] p-4 pr-14 text-xs leading-5 text-[#d5d9e3]"><code>{value}</code></pre><button onClick={() => copy(id, value)} className="absolute right-3 top-3 rounded-md p-1.5 text-[#9aa3b5] hover:bg-white/10" aria-label="Copy code">{copied === id ? <Check className="h-4 w-4"/> : <Copy className="h-4 w-4"/>}</button></div>;
  return <div className="mx-auto max-w-4xl space-y-6"><div><p className="text-xs uppercase tracking-widest text-[#756ca0]">Develop</p><h1 className="mt-1 text-2xl font-semibold">SDKs & installation</h1><p className="mt-2 text-sm text-[#70776f]">Use the project-specific credentials below to add Orteyo to your application.</p></div><Card><CardHeader><div className="flex items-center justify-between"><div><CardTitle>{project?.name ?? "Current project"}</CardTitle><CardDescription className="mt-1">Public project identifier</CardDescription></div><Badge variant="default"><Code2 className="mr-1 h-3 w-3"/>JavaScript / TypeScript</Badge></div></CardHeader><CardContent><code className="rounded bg-[#f4f5ef] px-2 py-1 text-xs">{publicId}</code><p className="mt-3 text-xs leading-5 text-[#70776f]">Secret API keys are server credentials. Keep them in server environment variables and never bundle them into browser JavaScript.</p></CardContent></Card><Card><CardHeader><CardTitle className="flex items-center gap-2"><Terminal className="h-4 w-4"/>Node.js / Next.js</CardTitle><CardDescription>Start verifications from a server route using the API key created for this project.</CardDescription></CardHeader><CardContent><p className="mb-3 text-xs text-[#70776f]">Store <code>ORTEYO_SECRET_KEY</code> in your server environment. API keys are managed in Project → API Keys.</p><Snippet id="server" value={serverExample}/></CardContent></Card><Card><CardHeader><CardTitle>React</CardTitle><CardDescription>Have the browser call your backend. Your backend can then start a verification and return a short-lived session URL when enabled for your workflow.</CardDescription></CardHeader><CardContent><Snippet id="react" value={reactExample}/></CardContent></Card><div className="rounded-xl border border-amber-300/40 bg-amber-50 p-4 text-xs leading-5 text-amber-900">Browser session tokens are not currently issued by this project API. Do not send an Orteyo secret key from a React or other browser client.</div></div>;
}
