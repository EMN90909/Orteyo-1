"use client";

import React, { useEffect, useState } from "react";
import { Play, Plus, RefreshCw, Trash2, Webhook } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

interface WebhookItem {
  id: string;
  url: string;
  description: string | null;
  eventsJson: string;
  isActive: boolean;
  deliveries: Array<{
    id: string;
    eventType: string;
    status: string;
    httpStatus: number | null;
    attempts: number;
    errorMessage: string | null;
    createdAt: string;
  }>;
}

export default function WebhooksPage() {
  const { toast } = useToast();
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [availableEvents, setAvailableEvents] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    "verification.completed",
    "verification.failed",
  ]);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    fetch("/api/webhooks")
      .then((r) => r.json())
      .then((d) => {
        setWebhooks(d.webhooks || []);
        setAvailableEvents(d.availableEvents || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const createWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, events: selectedEvents }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Error", description: data.error, variant: "error" });
      return;
    }
    setRevealedSecret(data.signingSecret);
    setUrl("");
    toast({ title: "Webhook endpoint added", variant: "success" });
    load();
  };

  const testWebhook = async (webhookId: string) => {
    await fetch("/api/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "test", webhookId }),
    });
    toast({ title: "Test event dispatched", variant: "info" });
    setTimeout(load, 800);
  };

  const replayDelivery = async (deliveryId: string) => {
    await fetch("/api/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "replay", deliveryId }),
    });
    toast({ title: "Event replayed", variant: "info" });
    load();
  };

  const deleteWebhook = async (id: string) => {
    await fetch(`/api/webhooks?id=${id}`, { method: "DELETE" });
    toast({ title: "Webhook removed", variant: "info" });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Webhooks</h1>
        <p className="text-xs text-[#70776f]">
          Receive real-time HMAC-SHA256 signed notifications when verification events occur.
        </p>
      </div>

      {revealedSecret && (
        <div className="rounded-xl border border-[#4ca56a]/40 bg-[#4ca56a]/10 p-4 text-xs">
          <p className="font-semibold text-[#4ca56a]">
            Save your signing secret now—it will not be shown again:
          </p>
          <code className="mt-1 block font-mono text-[#1a1d1a]">{revealedSecret}</code>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Add Webhook Endpoint</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createWebhook} className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input
                type="url"
                required
                placeholder="https://your-app.com/api/webhooks/orteyo"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="flex-1"
              />
              <Button type="submit">
                <Plus className="h-4 w-4" />
                Create Endpoint
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {availableEvents.map((ev) => {
                const active = selectedEvents.includes(ev);
                return (
                  <button
                    key={ev}
                    type="button"
                    onClick={() =>
                      setSelectedEvents((prev) =>
                        active ? prev.filter((x) => x !== ev) : [...prev, ev]
                      )
                    }
                    className={`rounded-md border px-2.5 py-1 font-mono text-[11px] cursor-pointer ${
                      active
                        ? "border-[#4a8f5a] bg-[#4a8f5a]/15 text-[#1a1d1a]"
                        : "border-[#e5e8e0] bg-[#f4f5ef] text-[#70776f]"
                    }`}
                  >
                    {ev}
                  </button>
                );
              })}
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : webhooks.length === 0 ? (
        <EmptyState
          icon={<Webhook className="h-5 w-5" />}
          title="No webhooks configured"
          description="Add a webhook endpoint above to stream real-time verification events."
        />
      ) : (
        <div className="space-y-4">
          {webhooks.map((wh) => (
            <Card key={wh.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="font-mono text-sm">{wh.url}</CardTitle>
                  <CardDescription>
                    Events: {JSON.parse(wh.eventsJson).join(", ")}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => testWebhook(wh.id)}>
                    <Play className="h-3.5 w-3.5" />
                    Test
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => deleteWebhook(wh.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-[#c64843]" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {wh.deliveries.length === 0 ? (
                  <p className="text-xs text-[#70776f]">No deliveries yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {wh.deliveries.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <StatusBadge status={d.status} />
                          <span className="font-mono">{d.eventType}</span>
                          {d.httpStatus && (
                            <span className="text-[#70776f]">HTTP {d.httpStatus}</span>
                          )}
                          {d.errorMessage && (
                            <span className="text-[#c64843]">{d.errorMessage}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[#70776f]">{formatDateTime(d.createdAt)}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => replayDelivery(d.id)}
                          >
                            <RefreshCw className="h-3 w-3" />
                            Replay
                          </Button>
                        </div>
                      </div>
                    ))}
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
