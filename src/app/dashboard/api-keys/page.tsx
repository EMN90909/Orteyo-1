"use client";

import React, { useEffect, useState } from "react";
import { Copy, KeyRound, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

interface ApiKeyItem {
  id: string;
  name: string;
  environment: string;
  keyPrefix: string;
  last4: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export default function ApiKeysPage() {
  const { toast } = useToast();
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [environment, setEnvironment] = useState("DEVELOPMENT");
  const [newSecret, setNewSecret] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    fetch("/api/api-keys")
      .then((r) => r.json())
      .then((d) => setKeys(d.keys || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const createKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, environment }),
    });
    const data = await res.json();
    if (res.ok) {
      setNewSecret(data.secret);
      setName("");
      toast({ title: "API key created", variant: "success" });
      load();
    } else {
      toast({ title: "Error", description: data.error, variant: "error" });
    }
  };

  const rotateKey = async (keyId: string) => {
    const res = await fetch("/api/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rotate", keyId }),
    });
    const data = await res.json();
    if (res.ok) {
      setNewSecret(data.secret);
      toast({ title: "Key rotated", variant: "success" });
      load();
    }
  };

  const revokeKey = async (id: string) => {
    await fetch(`/api/api-keys?id=${id}`, { method: "DELETE" });
    toast({ title: "Key revoked", variant: "info" });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">API Keys</h1>
        <p className="text-xs text-[#70776f]">
          Manage hashed test and production API keys. Secret keys are only revealed once upon creation.
        </p>
      </div>

      {newSecret && (
        <div className="flex items-center justify-between rounded-xl border border-[#4ca56a]/40 bg-[#4ca56a]/10 p-4">
          <div>
            <p className="text-xs font-semibold text-[#4ca56a]">
              Copy your secret API key now—you won&apos;t be able to see it again:
            </p>
            <code className="mt-1 block font-mono text-xs text-[#1a1d1a]">{newSecret}</code>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              navigator.clipboard.writeText(newSecret);
              toast({ title: "Copied to clipboard", variant: "success" });
            }}
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Generate New Key</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createKey} className="flex flex-col gap-3 sm:flex-row">
            <Input
              required
              placeholder="e.g. Backend Production Service"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1"
            />
            <Select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
              className="sm:w-48"
            >
              <option value="DEVELOPMENT">Development (ort_test_)</option>
              <option value="PRODUCTION">Production (ort_live_)</option>
            </Select>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Create Key
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active & Revoked Keys</CardTitle>
          <CardDescription>SHA-256 hashed at rest</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-36 w-full" />
          ) : keys.length === 0 ? (
            <EmptyState
              icon={<KeyRound className="h-5 w-5" />}
              title="No API keys yet"
              description="Generate a test key above to start calling /api/v1 endpoints."
            />
          ) : (
            <div className="space-y-2">
              {keys.map((k) => (
                <div
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] px-4 py-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[#1a1d1a]">{k.name}</span>
                      <Badge variant={k.environment === "PRODUCTION" ? "success" : "warning"}>
                        {k.environment}
                      </Badge>
                      {k.revokedAt && <StatusBadge status="REVOKED" />}
                    </div>
                    <p className="mt-1 font-mono text-[#70776f]">
                      {k.keyPrefix}••••••••{k.last4} • Last used:{" "}
                      {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : "Never"}
                    </p>
                  </div>
                  {!k.revokedAt && (
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" size="sm" onClick={() => rotateKey(k.id)}>
                        <RefreshCw className="h-3.5 w-3.5" />
                        Rotate
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => revokeKey(k.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
