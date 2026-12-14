import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionContext, hasPermission, writeAuditLog } from "@/lib/auth";
import { generateReference } from "@/lib/crypto";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.organizationRole) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(ctx.organizationRole, "billing:read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [pricingConfig, transactions, invoices, usageCount] = await Promise.all([
    prisma.pricingConfiguration.findUnique({
      where: { organizationId: ctx.organization.id },
    }),
    prisma.transaction.findMany({
      where: { organizationId: ctx.organization.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.invoice.findMany({
      where: { organizationId: ctx.organization.id },
      orderBy: { createdAt: "desc" },
      take: 24,
    }),
    prisma.usageRecord.count({
      where: { organizationId: ctx.organization.id },
    }),
  ]);

  const totalCostCents = transactions.reduce((acc, t) => acc + t.costCents, 0);
  const totalRevenueCents = transactions.reduce((acc, t) => acc + t.amountCents, 0);
  const totalMarginCents = transactions.reduce((acc, t) => acc + t.marginCents, 0);

  return NextResponse.json({
    pricingConfig,
    transactions,
    invoices,
    summary: {
      usageCount,
      totalCostCents,
      totalRevenueCents,
      totalMarginCents,
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    },
  });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.organization || !ctx.organizationRole) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(ctx.organizationRole, "billing:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === "generate_invoice") {
    const txns = await prisma.transaction.findMany({
      where: { organizationId: ctx.organization.id, status: "COMPLETED" },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const subtotalCents = txns.reduce((acc, t) => acc + Math.max(t.costCents, t.amountCents), 0);
    const invoice = await prisma.invoice.create({
      data: {
        organizationId: ctx.organization.id,
        invoiceNumber: generateReference("INV").toUpperCase(),
        periodStart: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        periodEnd: new Date(),
        subtotalCents,
        taxCents: 0,
        totalCents: subtotalCents,
        status: subtotalCents === 0 ? "PAID" : "OPEN",
        paidAt: subtotalCents === 0 ? new Date() : null,
      },
    });
    return NextResponse.json({ invoice }, { status: 201 });
  }

  const parsed = z
    .object({
      currency: z.enum(["USD", "KES", "EUR", "GBP"]).optional(),
      billingModel: z.enum(["ABSORB", "PASS_THROUGH", "MARKUP"]).optional(),
      individualPriceCents: z.number().int().min(0).max(50000).optional(),
      businessPriceCents: z.number().int().min(0).max(100000).optional(),
      livenessAddonCents: z.number().int().min(0).max(20000).optional(),
      ocrAddonCents: z.number().int().min(0).max(20000).optional(),
      serviceFeePercent: z.number().min(0).max(100).optional(),
      markupPercent: z.number().min(0).max(500).optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid pricing configuration" }, { status: 400 });
  }

  const updated = await prisma.pricingConfiguration.upsert({
    where: { organizationId: ctx.organization.id },
    create: {
      organizationId: ctx.organization.id,
      ...parsed.data,
    },
    update: parsed.data,
  });

  await writeAuditLog({
    organizationId: ctx.organization.id,
    userId: ctx.user.id,
    action: "billing.pricing_updated",
    resourceType: "PricingConfiguration",
    resourceId: updated.id,
  });

  return NextResponse.json({ pricingConfig: updated });
}
