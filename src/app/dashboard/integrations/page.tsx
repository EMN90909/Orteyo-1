"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Plug, Power, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { Skeleton } from "@/components/ui/empty-state";

interface IntegrationItem {
  providerSlug: string;
  category: string;
  name: string;
  description: string;
  fields: string[];
  status: string;
  lastTestedAt: string | null;
}

export default function IntegrationsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<IntegrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    fetch("/api/integrations")
      .then((r) => r.json())
      .then((d) => setItems(d.integrations || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const saveCredentials = async (providerSlug: string) => {
    const res = await fetch("/api/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerSlug, action: "save", credentials: formValues }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Save failed", description: data.error, variant: "error" });
      return;
    }
    toast({ title: "Credentials encrypted & saved", variant: "success" });
    setEditing(null);
    setFormValues({});
    load();
  };

  const testConnection = async (providerSlug: string) => {
    const res = await fetch("/api/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerSlug, action: "test" }),
    });
    const data = await res.json();
    toast({
      title: data.ok ? "Connection verified" : "Test failed",
      description: data.error,
      variant: data.ok ? "success" : "error",
    });
    load();
  };

  const disconnect = async (providerSlug: string) => {
    await fetch("/api/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerSlug, action: "disconnect" }),
    });
    toast({ title: "Integration disconnected", variant: "info" });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Integrations Directory</h1>
        <p className="text-xs text-[#70776f]">
          Configure AI models, registry data providers, OCR, biometrics, payments, and S3 storage.
          Secret credentials are encrypted with AES-256-GCM and never displayed after saving.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={item.providerSlug} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="default" className="mb-2">
                      {item.category}
                    </Badge>
                    <CardTitle>{item.name}</CardTitle>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
                <CardDescription className="mt-1">{item.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {editing === item.providerSlug ? (
                  <div className="space-y-2.5 rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] p-3">
                    {item.fields.map((field) => (
                      <div key={field} className="space-y-1">
                        <label className="text-[11px] font-mono text-[#70776f]">{field}</label>
                        <Input
                          type={field.toLowerCase().includes("key") || field.toLowerCase().includes("secret") ? "password" : "text"}
                          placeholder={`Enter ${field}`}
                          value={formValues[field] || ""}
                          onChange={(e) =>
                            setFormValues({ ...formValues, [field]: e.target.value })
                          }
                        />
                      </div>
                    ))}
                    <div className="flex gap-2 pt-1">
                      <Button size="sm" onClick={() => saveCredentials(item.providerSlug)}>
                        Save Encrypted
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditing(null);
                          setFormValues({});
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditing(item.providerSlug);
                        setFormValues({});
                      }}
                    >
                      <Plug className="h-3.5 w-3.5" />
                      {item.status === "CONNECTED" ? "Update Credentials" : "Configure"}
                    </Button>
                    {item.status === "CONNECTED" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => testConnection(item.providerSlug)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Test
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => disconnect(item.providerSlug)}
                        >
                          <Power className="h-3.5 w-3.5 text-[#c64843]" />
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
