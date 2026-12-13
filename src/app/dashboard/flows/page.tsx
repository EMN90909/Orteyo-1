"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Layers, Plus, Workflow } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

interface FlowItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  targetType: string;
  status: string;
  updatedAt: string;
  versions: Array<{
    id: string;
    versionNumber: number;
    status: string;
    steps: Array<{ id: string }>;
  }>;
}

export default function FlowsPage() {
  const { toast } = useToast();
  const [flows, setFlows] = useState<FlowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [targetType, setTargetType] = useState("INDIVIDUAL");
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    fetch("/api/flows")
      .then((r) => r.json())
      .then((d) => setFlows(d.flows || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const createFlow = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, targetType }),
      });
      if (res.ok) {
        toast({ title: "Verification flow created", variant: "success" });
        setName("");
        load();
      }
    } finally {
      setCreating(false);
    }
  };

  const duplicateFlow = async (flowId: string) => {
    const res = await fetch("/api/flows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "duplicate", flowId }),
    });
    if (res.ok) {
      toast({ title: "Flow duplicated", variant: "success" });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Verification Flows</h1>
        <p className="text-xs text-[#70776f]">
          Create, version, duplicate, and publish customizable verification experiences.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create New Flow</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createFlow} className="flex flex-col gap-3 sm:flex-row">
            <Input
              required
              placeholder="e.g. Fintech Onboarding KYC"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1"
            />
            <Select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value)}
              className="sm:w-44"
            >
              <option value="INDIVIDUAL">Individual KYC</option>
              <option value="BUSINESS">Business KYB</option>
              <option value="HYBRID">Hybrid KYC + KYB</option>
            </Select>
            <Button type="submit" loading={creating}>
              <Plus className="h-4 w-4" />
              Create Flow
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : flows.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No verification flows yet"
          description="Create your first verification flow above and customize it in the Visual Workflow Builder."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {flows.map((f) => {
            const latest = f.versions[0];
            return (
              <Card key={f.id}>
                <CardHeader className="flex flex-row items-start justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {f.name}
                      <StatusBadge status={f.status} />
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {f.targetType} • v{latest?.versionNumber ?? 1} •{" "}
                      {latest?.steps.length ?? 0} steps • Updated {formatDateTime(f.updatedAt)}
                    </CardDescription>
                  </div>
                  <Badge variant="default" className="font-mono">
                    {f.slug}
                  </Badge>
                </CardHeader>
                <CardContent className="flex items-center gap-2 pt-2">
                  <Link href={`/dashboard/builder?flowId=${f.id}`}>
                    <Button size="sm">
                      <Workflow className="h-3.5 w-3.5" />
                      Open in Builder
                    </Button>
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => duplicateFlow(f.id)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
