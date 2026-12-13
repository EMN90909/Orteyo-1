"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { UserCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/utils";

interface IndividualItem {
  id: string;
  fullName: string;
  email: string | null;
  nationality: string | null;
  documentType: string | null;
  documentNumber: string | null;
  status: string;
  createdAt: string;
  verifications: Array<{ reference: string; riskScore: number }>;
}

export default function IndividualsPage() {
  const [items, setItems] = useState<IndividualItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/individuals")
      .then((r) => r.json())
      .then((d) => setItems(d.individuals || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Individuals</h1>
          <p className="text-xs text-[#70776f]">
            Verified and pending individual profiles in your organization.
          </p>
        </div>
        <Link href="/dashboard/verifications">
          <Button size="sm">Verify Individual</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Individual Directory</CardTitle>
          <CardDescription>Extracted identity metadata (separated from raw documents)</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="h-5 w-5" />}
              title="No individuals yet"
              description="Run an individual KYC verification to see extracted identity records here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e5e8e0] text-[#70776f]">
                    <th className="pb-2.5 font-medium">Full Name</th>
                    <th className="pb-2.5 font-medium">Document</th>
                    <th className="pb-2.5 font-medium">Nationality</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 font-medium">Latest Ref</th>
                    <th className="pb-2.5 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e8e0]/60">
                  {items.map((ind) => (
                    <tr key={ind.id}>
                      <td className="py-3 font-medium text-[#1a1d1a]">{ind.fullName}</td>
                      <td className="py-3 text-[#70776f]">
                        {ind.documentType || "—"} {ind.documentNumber ? `(${ind.documentNumber})` : ""}
                      </td>
                      <td className="py-3 text-[#70776f]">{ind.nationality || "—"}</td>
                      <td className="py-3">
                        <StatusBadge status={ind.status} />
                      </td>
                      <td className="py-3 font-mono text-[#70776f]">
                        {ind.verifications[0]?.reference || "—"}
                      </td>
                      <td className="py-3 text-[#70776f]">{formatDateTime(ind.createdAt)}</td>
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
