"use client";

import React, { useEffect, useState } from "react";
import {useRouter} from "next/navigation";
import { Shield, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";
import { Skeleton } from "@/components/ui/empty-state";

export default function SettingsPage() {
  const { toast } = useToast();
  const router=useRouter();
  const [loading, setLoading] = useState(true);
  const [org, setOrg] = useState({
    name: "",
    country: "KE",
    website: "",
    retentionDays: 30,
    cacheTtlHours: 168,
    defaultEnvironment: "DEVELOPMENT",
  });
  const [newOrgName, setNewOrgName] = useState("");
  const [verifyToken, setVerifyToken] = useState("");
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; action: string; resourceType: string; actorType: string; createdAt: string }>
  >([]);

  const load = async () => {
    setLoading(true);
    fetch("/api/organizations/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.organization) setOrg(d.organization);
        setAuditLogs(d.auditLogs || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/organizations/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: org.name,
        country: org.country,
        website: org.website || "",
        retentionDays: Number(org.retentionDays),
        cacheTtlHours: Number(org.cacheTtlHours),
        defaultEnvironment: org.defaultEnvironment,
      }),
    });
    if (res.ok) {
      toast({ title: "Organization settings updated", variant: "success" });
      load();
    }
  };

  const runRetentionCleanup = async () => {
    const res = await fetch("/api/organizations/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "run_retention_cleanup" }),
    });
    const data = await res.json();
    toast({
      title: "Retention cleanup executed",
      description: `Purged ${data.purgedCount} expired document(s).`,
      variant: "info",
    });
  };

  const createNewOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/organizations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newOrgName, country: org.country }),
    });
    if (res.ok) {
      toast({ title: "New organization created", variant: "success" });
      setNewOrgName("");
      router.refresh(); load();
    }
  };

  const verifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: verifyToken }),
    });
    if (res.ok) {
      toast({ title: "Email verified", variant: "success" });
      window.location.reload();
    } else {
      toast({ title: "Invalid verification token", variant: "error" });
    }
  };

  if (loading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="grid gap-8 md:grid-cols-[180px_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="flex flex-wrap gap-2 md:sticky md:top-24 md:self-start md:flex-col"><h2 className="w-full text-sm font-semibold mb-2">Settings</h2>{[["general","General"],["accounts","Organizations & account"],["audit","Audit log"],["danger","Account deletion"]].map(([id,label])=><a key={id} className="rounded-md px-3 py-2 text-sm hover:bg-[#F4F5F2]" href={"#"+id}>{label}</a>)}</nav><div className="space-y-8 min-w-0">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Organization & Security Settings</h1>
        <p className="text-xs text-[#70776f]">
          Manage data retention, intelligent cache TTL, environment defaults, and audit logs.
        </p>
      </div>

      <Card id="general" className="scroll-mt-24">
        <CardHeader>
          <CardTitle>General & Data Protection Policies</CardTitle>
          <CardDescription>
            Original ID documents are encrypted at rest and automatically purged after retention expires.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveSettings} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs text-[#70776f]">Organization Name</label>
              <Input
                value={org.name}
                onChange={(e) => setOrg({ ...org, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#70776f]">Default Environment</label>
              <Select
                value={org.defaultEnvironment}
                onChange={(e) => setOrg({ ...org, defaultEnvironment: e.target.value })}
              >
                <option value="DEVELOPMENT">DEVELOPMENT</option>
                <option value="PRODUCTION">PRODUCTION</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#70776f]">Document Retention (days)</label>
              <Input
                type="number"
                min={1}
                max={365}
                value={org.retentionDays}
                onChange={(e) => setOrg({ ...org, retentionDays: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#70776f]">Business Cache Freshness TTL (hours)</label>
              <Input
                type="number"
                min={1}
                max={8760}
                value={org.cacheTtlHours}
                onChange={(e) => setOrg({ ...org, cacheTtlHours: Number(e.target.value) })}
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap gap-3">
              <Button type="submit">Save Settings</Button>
              <Button type="button" variant="secondary" onClick={runRetentionCleanup}>
                <Trash2 className="h-3.5 w-3.5" />
                Run Document Retention Cleanup Now
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div id="accounts" className="scroll-mt-24 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Create Additional Organization</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={createNewOrg} className="flex gap-2">
              <Input
                required
                placeholder="New organization name"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
              />
              <Button type="submit">Create</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Verify Email Address</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={verifyEmail} className="flex gap-2">
              <Input
                required
                placeholder="Paste verification token"
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
              />
              <Button type="submit" variant="secondary">
                Verify
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card id="audit" className="scroll-mt-24">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#756ca0]" />
            Security Audit Log
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] px-3 py-2 text-xs"
            >
              <div>
                <span className="font-mono text-[#1a1d1a]">{log.action}</span>
                <span className="ml-2 text-[#70776f]">
                  ({log.actorType} → {log.resourceType})
                </span>
              </div>
              <span className="text-[#70776f]">{formatDateTime(log.createdAt)}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card id="danger" className="scroll-mt-24 border-[#c64843]/40">
        <CardHeader>
          <CardTitle className="text-[#c64843]">Account Deletion</CardTitle>
          <CardDescription>
            Permanently deactivate your account and revoke all active sessions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              if (!window.confirm("Delete your account? This action cannot be undone.")) return;
              const res = await fetch("/api/organizations/settings", { method: "DELETE" });
              if (res.ok) {
                window.location.href = "/auth/signin";
              }
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete My Account
          </Button>
        </CardContent>
      </Card>
    </div></div>
  );
}
