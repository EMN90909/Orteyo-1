"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, RefreshCw, Zap } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateTime } from "@/lib/utils";

interface BusinessItem {
  id: string;
  companyName: string;
  registrationNumber: string;
  country: string;
  registrationStatus: string | null;
  status: string;
  createdAt: string;
}

interface CacheEntry {
  id: string;
  companyIdentifier: string;
  companyName: string;
  country: string;
  provider: string;
  resultStatus: string;
  verifiedAt: string;
  expiresAt: string;
  hitCount: number;
  costSavedCents: number;
}

export default function BusinessesPage() {
  const { toast } = useToast();
  const [businesses, setBusinesses] = useState<BusinessItem[]>([]);
  const [cacheEntries, setCacheEntries] = useState<CacheEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    fetch("/api/businesses")
      .then((r) => r.json())
      .then((d) => {
        setBusinesses(d.businesses || []);
        setCacheEntries(d.cacheEntries || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const invalidate = async (cacheId: string) => {
    const res = await fetch(`/api/businesses?cacheId=${cacheId}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Cache entry invalidated", variant: "success" });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Businesses & Smart Cache</h1>
          <p className="text-xs text-[#70776f]">
            Verified corporate entities and public registry cache entries.
          </p>
        </div>
        <Link href="/dashboard/verifications">
          <Button size="sm">Verify Business</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Organization Businesses</CardTitle>
          <CardDescription>Company records verified for your organization</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-36 w-full" />
          ) : businesses.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title="No businesses verified yet"
              description="Submit a business verification to check official registry records and populate smart cache."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e5e8e0] text-[#70776f]">
                    <th className="pb-2.5 font-medium">Company</th>
                    <th className="pb-2.5 font-medium">Reg Number</th>
                    <th className="pb-2.5 font-medium">Country</th>
                    <th className="pb-2.5 font-medium">Registry Status</th>
                    <th className="pb-2.5 font-medium">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e8e0]/60">
                  {businesses.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 font-medium text-[#1a1d1a]">{b.companyName}</td>
                      <td className="py-3 font-mono text-[#70776f]">{b.registrationNumber}</td>
                      <td className="py-3">{b.country}</td>
                      <td className="py-3 text-[#70776f]">{b.registrationStatus || "—"}</td>
                      <td className="py-3">
                        <StatusBadge status={b.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-[#4ca56a]" />
            Intelligent Verification Cache (Public Registry Facts Only)
          </CardTitle>
          <CardDescription>
            Reusable public company verification results. Private tenant data is never cached here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {cacheEntries.length === 0 ? (
            <p className="text-xs text-[#70776f]">No active cache entries.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e5e8e0] text-[#70776f]">
                    <th className="pb-2.5 font-medium">Company</th>
                    <th className="pb-2.5 font-medium">Country / ID</th>
                    <th className="pb-2.5 font-medium">Hits</th>
                    <th className="pb-2.5 font-medium">Saved</th>
                    <th className="pb-2.5 font-medium">Expires</th>
                    <th className="pb-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e8e0]/60">
                  {cacheEntries.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 font-medium text-[#1a1d1a]">{c.companyName}</td>
                      <td className="py-3 font-mono text-[#70776f]">
                        {c.country} • {c.companyIdentifier}
                      </td>
                      <td className="py-3 font-mono">{c.hitCount}</td>
                      <td className="py-3 font-mono text-[#4ca56a]">
                        {formatCurrency(c.costSavedCents)}
                      </td>
                      <td className="py-3 text-[#70776f]">{formatDateTime(c.expiresAt)}</td>
                      <td className="py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => invalidate(c.id)}
                        >
                          <RefreshCw className="h-3 w-3" />
                          Invalidate
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
