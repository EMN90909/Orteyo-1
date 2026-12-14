"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

type Provider = { provider: string; status: string; model: string };
const info: Record<string, { name: string; model: string }> = { openai: { name: "OpenAI", model: "gpt-4o-mini" }, anthropic: { name: "Anthropic Claude", model: "claude-3-5-sonnet-latest" }, gemini: { name: "Google Gemini", model: "gemini-2.0-flash" } };

export default function ProviderSettingsPage() {
  const { toast } = useToast();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [values, setValues] = useState<Record<string, { apiKey: string; model: string }>>({});
  const [loading, setLoading] = useState(true);
  const load = () => fetch("/api/provider-configurations").then((r) => r.json()).then((data) => { setProviders(data.providers ?? []); setValues(Object.fromEntries((data.providers ?? []).map((p: Provider) => [p.provider, { apiKey: "", model: p.model || info[p.provider].model }]))); }).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);
  const save = async (provider: string) => { const res = await fetch("/api/provider-configurations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, ...values[provider] }) }); const data = await res.json(); toast({ title: res.ok ? "AI provider verified" : "Could not configure provider", description: res.ok ? "Charlotte AI can now use this provider." : data.error, variant: res.ok ? "success" : "error" }); if (res.ok) load(); };
  return <div className="mx-auto max-w-3xl space-y-6"><div><p className="text-xs uppercase tracking-widest text-[#756ca0]">Organization configuration</p><h1 className="mt-1 text-2xl font-semibold">AI providers</h1><p className="mt-2 text-sm text-[#70776f]">Provider credentials are managed separately from the five project connectors. Keys are encrypted and checked before they are saved.</p></div>{loading ? <p className="text-sm text-[#70776f]">Loading provider settings…</p> : providers.map((p) => <Card key={p.provider}><CardHeader><div className="flex items-center justify-between"><CardTitle>{info[p.provider].name}</CardTitle><Badge variant={p.status === "CONNECTED" || p.status === "ENVIRONMENT" ? "success" : "default"}>{p.status}</Badge></div><CardDescription>Used by Charlotte AI across this organization.</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-[1fr_220px_auto]"><Input type="password" placeholder="API key" value={values[p.provider]?.apiKey ?? ""} onChange={(e) => setValues({ ...values, [p.provider]: { ...values[p.provider], apiKey: e.target.value } })}/><Input placeholder={info[p.provider].model} value={values[p.provider]?.model ?? ""} onChange={(e) => setValues({ ...values, [p.provider]: { ...values[p.provider], model: e.target.value } })}/><Button onClick={() => save(p.provider)}>Verify & save</Button></CardContent></Card>)}</div>;
}
