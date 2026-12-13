import { prisma } from "@/lib/prisma";
import { generateReference } from "@/lib/crypto";

export interface ChargeCalculation {
  baseCostCents: number;
  customerChargeCents: number;
  marginCents: number;
  currency: string;
  billingModel: string;
}

export async function calculateVerificationCharge(params: {
  organizationId: string;
  type: "INDIVIDUAL" | "BUSINESS";
  servedFromCache?: boolean;
  includeLiveness?: boolean;
  includeOcr?: boolean;
}): Promise<ChargeCalculation> {
  const config = await prisma.pricingConfiguration.findUnique({
    where: { organizationId: params.organizationId },
  });

  const currency = config?.currency ?? "USD";
  const billingModel = config?.billingModel ?? "ABSORB";

  let baseCostCents =
    params.type === "BUSINESS"
      ? params.servedFromCache
        ? 0
        : config?.businessPriceCents ?? 450
      : config?.individualPriceCents ?? 150;

  if (params.type === "INDIVIDUAL") {
    if (params.includeLiveness) {
      baseCostCents += config?.livenessAddonCents ?? 75;
    }
    if (params.includeOcr) {
      baseCostCents += config?.ocrAddonCents ?? 50;
    }
  }

  let customerChargeCents = 0;
  if (billingModel === "PASS_THROUGH") {
    const feeMultiplier = 1 + (config?.serviceFeePercent ?? 0) / 100;
    customerChargeCents = Math.round(baseCostCents * feeMultiplier);
  } else if (billingModel === "MARKUP") {
    const markupMultiplier = 1 + (config?.markupPercent ?? 25) / 100;
    const feeMultiplier = 1 + (config?.serviceFeePercent ?? 0) / 100;
    customerChargeCents = Math.round(baseCostCents * markupMultiplier * feeMultiplier);
  }

  const marginCents = customerChargeCents - baseCostCents;

  return {
    baseCostCents,
    customerChargeCents,
    marginCents,
    currency,
    billingModel,
  };
}

export async function recordVerificationTransaction(params: {
  organizationId: string;
  verificationId: string;
  charge: ChargeCalculation;
}) {
  if (params.charge.baseCostCents === 0 && params.charge.customerChargeCents === 0) {
    return null;
  }

  return prisma.transaction.create({
    data: {
      organizationId: params.organizationId,
      verificationId: params.verificationId,
      type: "VERIFICATION_CHARGE",
      provider: process.env.STRIPE_SECRET_KEY ? "STRIPE" : "INTERNAL",
      providerRef: generateReference("txn"),
      status: "COMPLETED",
      amountCents: params.charge.customerChargeCents,
      costCents: params.charge.baseCostCents,
      marginCents: params.charge.marginCents,
      currency: params.charge.currency,
      metadataJson: JSON.stringify({
        billingModel: params.charge.billingModel,
      }),
    },
  });
}
