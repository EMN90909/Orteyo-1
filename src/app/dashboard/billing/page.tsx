"use client";

import React, { useEffect, useState } from "react";
import { CreditCard, FileText, TrendingUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { Skeleton } from "@/components/ui/empty-state";

interface PricingConfig {
  currency: string;
  billingModel: string;
  individualPriceCents: number;
  businessPriceCents: number;
  livenessAddonCents: number;
  ocrAddonCents: number;
  serviceFeePercent: number;
  markupPercent: number;
}

export default function BillingPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<PricingConfig>({
    currency: "USD",
    billingModel: "ABSORB",
    individualPriceCents: 150,
    businessPriceCents: 450,
    livenessAddonCents: 75,
    ocrAddonCents: 50,
    serviceFeePercent: 0,
    markupPercent: 25,
  });
  const [summary, setSummary] = useState({
    usageCount: 0,
    totalCostCents: 0,
    totalRevenueCents: 0,
    totalMarginCents: 0,
    stripeConfigured: false,
  });
  const [transactions, setTransactions] = useState<
    Array<{ id: string; providerRef: string; status: string; amountCents: number; costCents: number; marginCents: number; createdAt: string }>
  >([]);
  const [invoices, setInvoices] = useState<
    Array<{ id: string; invoiceNumber: string; totalCents: number; status: string; createdAt: string }>
  >([]);

  const load = async () => {
    setLoading(true);
    fetch("/api/billing")
      .then((r) => r.json())
      .then((d) => {
        if (d.pricingConfig) setConfig(d.pricingConfig);
        if (d.summary) setSummary(d.summary);
        setTransactions(d.transactions || []);
        setInvoices(d.invoices || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const savePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/billing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    if (res.ok) {
      toast({ title: "Pricing configuration saved", variant: "success" });
      load();
    }
  };

  const generateInvoice = async () => {
    const res = await fetch("/api/billing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "generate_invoice" }),
    });
    if (res.ok) {
      toast({ title: "Invoice generated", variant: "success" });
      load();
    }
  };

  if (loading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Custom Pricing & Billing</h1>
          <p className="text-xs text-[#70776f]">
            Configure verification pricing, customer pass-through or markup, and review margins.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <StatusBadge status={summary.stripeConfigured ? "CONNECTED" : "DISCONNECTED"} />
          <span className="text-xs text-[#70776f]">
            {summary.stripeConfigured ? "Stripe Active" : "Stripe Setup Required"}
          </span>
          <Button size="sm" variant="secondary" onClick={generateInvoice}>
            <FileText className="h-3.5 w-3.5" />
            Generate Invoice
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-[#70776f]">Verification Costs</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatCurrency(summary.totalCostCents, config.currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-[#70776f]">Customer Charges</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatCurrency(summary.totalRevenueCents, config.currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-[#70776f] flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5 text-[#4ca56a]" />
              Estimated Margin
            </p>
            <p className="mt-1 text-2xl font-semibold text-[#4ca56a]">
              {formatCurrency(summary.totalMarginCents, config.currency)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#4a8f5a]" />
            Server-Side Pricing Configuration
          </CardTitle>
          <CardDescription>
            All charges are calculated on the server—client-supplied amounts are never trusted.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={savePricing} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs text-[#70776f]">Billing Model</label>
              <Select
                value={config.billingModel}
                onChange={(e) => setConfig({ ...config, billingModel: e.target.value })}
              >
                <option value="ABSORB">Absorb verification costs</option>
                <option value="PASS_THROUGH">Pass through to customer</option>
                <option value="MARKUP">Charge customer with markup</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#70776f]">Currency</label>
              <Select
                value={config.currency}
                onChange={(e) => setConfig({ ...config, currency: e.target.value })}
              >
                <option value="USD">USD</option>
                <option value="KES">KES</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#70776f]">Markup (%)</label>
              <Input
                type="number"
                value={config.markupPercent}
                onChange={(e) =>
                  setConfig({ ...config, markupPercent: Number(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#70776f]">Individual Price (cents)</label>
              <Input
                type="number"
                value={config.individualPriceCents}
                onChange={(e) =>
                  setConfig({ ...config, individualPriceCents: Number(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#70776f]">Business Price (cents)</label>
              <Input
                type="number"
                value={config.businessPriceCents}
                onChange={(e) =>
                  setConfig({ ...config, businessPriceCents: Number(e.target.value) })
                }
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full">
                Save Pricing Rules
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Transaction History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {transactions.length === 0 ? (
              <p className="text-xs text-[#70776f]">No transactions recorded yet.</p>
            ) : (
              transactions.slice(0, 10).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono">{t.providerRef}</span>
                    <p className="text-[11px] text-[#70776f]">{formatDateTime(t.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono">
                      Charge: {formatCurrency(t.amountCents, config.currency)}
                    </span>
                    <p className="text-[11px] text-[#70776f]">
                      Cost: {formatCurrency(t.costCents, config.currency)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoices</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {invoices.length === 0 ? (
              <p className="text-xs text-[#70776f]">No invoices generated yet.</p>
            ) : (
              invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono">{inv.invoiceNumber}</span>
                    <p className="text-[11px] text-[#70776f]">{formatDateTime(inv.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono">
                      {formatCurrency(inv.totalCents, config.currency)}
                    </span>
                    <StatusBadge status={inv.status} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
