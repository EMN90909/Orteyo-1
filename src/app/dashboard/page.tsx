"use client";
import { Check as StepCompleteIcon } from "lucide-react";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  ListChecks,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/empty-state";
import { formatCurrency, formatDateTime } from "@/lib/utils";

interface OverviewData {
  metrics: {
    totalVerifications: number;
    successfulVerifications: number;
    failedVerifications: number;
    pendingVerifications: number;
    needsReviewCount: number;
    successRate: number;
    rejectionRate: number;
    totalCostCents: number;
    totalChargedCents: number;
    estimatedSavingsCents: number;
    cachedVerifications: number;
    cacheHitRate: number;
    avgProcessingTimeMs: number;
    individualCount: number;
    businessCount: number;
    apiCallCount: number;
  };
  volumeSeries: Array<{
    date: string;
    individual: number;
    business: number;
    verified: number;
    rejected: number;
  }>;
  providerBreakdown: Array<{ provider: string; count: number }>;
  recentVerifications: Array<{
    id: string;
    reference: string;
    type: string;
    status: string;
    servedFromCache: boolean;
    costCents: number;
    createdAt: string;
    individual?: { fullName: string } | null;
    business?: { companyName: string; country: string } | null;
  }>;
}

export default function DashboardOverviewPage() {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,setError]=useState("");
  const [retry,setRetry]=useState(0);
  const [onboarding, setOnboarding] = useState<Array<{ id: string; label: string; href: string; done: boolean }> | null>(null);

  useEffect(() => {
    setLoading(true); setError("");
    const controller=new AbortController();
    fetch(`/api/dashboard/overview?range=${range}`,{signal:controller.signal})
      .then((r) => {if(!r.ok)throw new Error("Could not load overview."); return r.json();})
      .then((d) => {if(!controller.signal.aborted){if(!d.metrics)throw new Error("Invalid overview response.");setData(d);}})
      .catch((e)=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Could not load overview.");})
      .finally(() => {if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  }, [range,retry]);

  useEffect(() => {
    fetch("/api/projects/onboarding").then((r) => r.ok ? r.json() : null).then((d) => setOnboarding(d?.steps ?? null)).catch(()=>setOnboarding(null));
  }, []);

  const exportCsv = () => {
    if (!data?.recentVerifications.length) return;
    const rows = [
      ["Reference", "Type", "Subject", "Status", "Cached", "CostCents", "CreatedAt"],
      ...data.recentVerifications.map((v) => [
        v.reference,
        v.type,
        v.individual?.fullName || v.business?.companyName || "",
        v.status,
        String(v.servedFromCache),
        String(v.costCents),
        v.createdAt,
      ]),
    ];
    const csv = rows.map((r) => r.map(v => { const safe=/^[=+@\-\t\r]/.test(v) ? "\u0027"+v : v; return '"'+safe.replaceAll('"','""')+'"'; }).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orteyo-verifications-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if(error) return <section role="alert" className="border rounded-lg p-6"><h1 className="text-xl font-semibold">Overview unavailable</h1><p className="my-3 text-sm">{error}</p><Button onClick={()=>setRetry(n=>n+1)}>Retry</Button></section>;
  const m = data?.metrics;

  return (
    <div className="space-y-6">
      {onboarding && onboarding.some((step) => !step.done) && <Card><CardHeader><CardTitle className="flex items-center gap-2"><ListChecks className="h-4 w-4 text-[#756ca0]"/>Get your project live</CardTitle><CardDescription>Complete the setup steps for this application. Progress updates as you configure the project.</CardDescription></CardHeader><CardContent><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{onboarding.map((step) => <Link key={step.id} href={step.href} className={`flex items-center gap-2 rounded-lg border p-3 text-xs transition hover:bg-[#f4f5ef] ${step.done ? "border-[#4a8f5a]/30 text-[#4a8f5a]" : "border-[#e5e8e0] text-[#1a1d1a]"}`}><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${step.done ? "border-[#4a8f5a] bg-[#4a8f5a] text-white" : "border-[#b7beb4]"}`}>{step.done ? <StepCompleteIcon size={12} aria-label="Complete"/> : <span aria-label="Pending" className="h-1 w-1 rounded-full bg-current"/>}</span>{step.label}</Link>)}</div></CardContent></Card>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Verification Overview</h1>
          <p className="text-xs text-[#70776f]">
            Real-time verification volume, success rate, costs, and cache savings from your database.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="w-36"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="all">All time</option>
          </Select>
          <Button variant="secondary" size="sm" onClick={exportCsv} disabled={!m?.totalVerifications}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-[#70776f]">
              <span>Total Verifications</span>
              <Activity className="h-4 w-4 text-[#4a8f5a]" />
            </div>
            <p className="mt-2 text-2xl font-semibold">{m?.totalVerifications ?? 0}</p>
            <p className="mt-1 text-xs text-[#70776f]">
              {m?.individualCount ?? 0} individual • {m?.businessCount ?? 0} business
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-[#70776f]">
              <span>Success Rate</span>
              <CheckCircle2 className="h-4 w-4 text-[#4ca56a]" />
            </div>
            <p className="mt-2 text-2xl font-semibold">{m?.successRate ?? 0}%</p>
            <p className="mt-1 text-xs text-[#70776f]">
              {m?.successfulVerifications ?? 0} verified • {m?.failedVerifications ?? 0} rejected
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-[#70776f]">
              <span>Verification Costs</span>
              <DollarSign className="h-4 w-4 text-[#b67b2e]" />
            </div>
            <p className="mt-2 text-2xl font-semibold">
              {formatCurrency(m?.totalCostCents ?? 0)}
            </p>
            <p className="mt-1 text-xs text-[#70776f]">
              {m?.pendingVerifications ?? 0} pending / review • {m?.avgProcessingTimeMs ?? 0}ms avg
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-[#70776f]">
              <span>Cache Savings</span>
              <Zap className="h-4 w-4 text-[#756ca0]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-[#4ca56a]">
              {formatCurrency(m?.estimatedSavingsCents ?? 0)}
            </p>
            <p className="mt-1 text-xs text-[#70776f]">
              {m?.cachedVerifications ?? 0} cached hits ({m?.cacheHitRate ?? 0}% of KYB)
            </p>
          </CardContent>
        </Card>
      </div>

      {!m || m.totalVerifications === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5 text-[#4a8f5a]" />}
          title="No verifications recorded yet"
          description="Run your first individual KYC or business KYB verification—or generate an API key to integrate Orteyo into your app."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/dashboard/verifications">
                <Button size="sm">Run First Verification</Button>
              </Link>
              <Link href="/dashboard/api-keys">
                <Button variant="secondary" size="sm">
                  Create API Key
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-8">
              <CardHeader>
                <CardTitle>Verification Volume</CardTitle>
                <CardDescription>Daily individual vs business verifications</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex h-48 items-end gap-2 pt-4">
                  {data.volumeSeries.map((point) => {
                    const total = point.individual + point.business;
                    const maxTotal = Math.max(
                      1,
                      ...data.volumeSeries.map((p) => p.individual + p.business)
                    );
                    const heightPct = Math.round((total / maxTotal) * 100);
                    return (
                      <div key={point.date} className="flex flex-1 flex-col items-center gap-1.5">
                        <div className="w-full max-w-[36px] flex flex-col justify-end h-36 bg-[#f4f5ef] rounded-md overflow-hidden border border-[#e5e8e0]">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className="w-full bg-[#4a8f5a] transition-all"
                            title={`${point.date}: ${point.individual} individual, ${point.business} business`}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-[#70776f]">
                          {point.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader>
                <CardTitle>Individual vs Business</CardTitle>
                <CardDescription>Distribution & API activity</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="flex items-center gap-1.5 text-[#1a1d1a]">
                      <UserCheck className="h-3.5 w-3.5 text-[#4a8f5a]" />
                      Individual KYC
                    </span>
                    <span className="font-mono">{m.individualCount}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#f4f5ef] overflow-hidden">
                    <div
                      className="h-full bg-[#4a8f5a]"
                      style={{
                        width: `${Math.round((m.individualCount / m.totalVerifications) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="flex items-center gap-1.5 text-[#1a1d1a]">
                      <Building2 className="h-3.5 w-3.5 text-[#756ca0]" />
                      Business KYB
                    </span>
                    <span className="font-mono">{m.businessCount}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#f4f5ef] overflow-hidden">
                    <div
                      className="h-full bg-[#756ca0]"
                      style={{
                        width: `${Math.round((m.businessCount / m.totalVerifications) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#e5e8e0] space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#70776f]">API Calls Logged</span>
                    <span className="font-mono">{m.apiCallCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#70776f]">Needs Manual Review</span>
                    <span className="font-mono text-[#b67b2e]">{m.needsReviewCount}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent Activity Table */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recent Verification Activity</CardTitle>
                <CardDescription>Latest individual and business checks</CardDescription>
              </div>
              <Link href="/dashboard/verifications">
                <Button variant="ghost" size="sm">
                  View all
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e5e8e0] text-[#70776f]">
                      <th className="pb-2.5 font-medium">Reference</th>
                      <th className="pb-2.5 font-medium">Subject</th>
                      <th className="pb-2.5 font-medium">Type</th>
                      <th className="pb-2.5 font-medium">Status</th>
                      <th className="pb-2.5 font-medium">Source</th>
                      <th className="pb-2.5 font-medium">Cost</th>
                      <th className="pb-2.5 font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e8e0]/60">
                    {data.recentVerifications.map((v) => (
                      <tr key={v.id} className="hover:bg-[#f4f5ef]/60">
                        <td className="py-3 font-mono text-[#1a1d1a]">{v.reference}</td>
                        <td className="py-3 text-[#1a1d1a]">
                          {v.individual?.fullName || v.business?.companyName || "—"}
                        </td>
                        <td className="py-3 text-[#70776f]">{v.type}</td>
                        <td className="py-3">
                          <StatusBadge status={v.status} />
                        </td>
                        <td className="py-3 text-[#70776f]">
                          {v.servedFromCache ? (
                            <span className="text-[#4ca56a]">Cache Hit</span>
                          ) : (
                            "Provider"
                          )}
                        </td>
                        <td className="py-3 font-mono">{formatCurrency(v.costCents)}</td>
                        <td className="py-3 text-[#70776f]">{formatDateTime(v.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
