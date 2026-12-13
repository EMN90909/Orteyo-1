import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto";
import { runBusinessRegistryLookup, type BusinessRegistryOutput } from "@/lib/providers/verification";

export const DEFAULT_BUSINESS_LOOKUP_COST_CENTS = 450;

export function buildBusinessCacheKey(country: string, registrationNumber: string): string {
  const normalized = `${country.trim().toUpperCase()}:${registrationNumber
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")}`;
  return sha256Hex(normalized);
}

export async function verifyBusinessWithCache(params: {
  country: string;
  registrationNumber: string;
  companyName: string;
  address?: string;
  businessType?: string;
  cacheTtlHours: number;
  bypassCache?: boolean;
}): Promise<{
  result: BusinessRegistryOutput;
  servedFromCache: boolean;
  cacheId: string | null;
  costCents: number;
  costSavedCents: number;
}> {
  const cacheKey = buildBusinessCacheKey(params.country, params.registrationNumber);
  const now = new Date();

  if (!params.bypassCache) {
    const cached = await prisma.verificationCache.findUnique({
      where: { cacheKey },
    });

    if (cached && !cached.invalidatedAt && cached.expiresAt > now) {
      const publicFacts = JSON.parse(cached.publicFactsJson);

      await prisma.verificationCache.update({
        where: { id: cached.id },
        data: {
          hitCount: { increment: 1 },
          costSavedCents: { increment: DEFAULT_BUSINESS_LOOKUP_COST_CENTS },
        },
      });

      return {
        result: {
          status: cached.resultStatus as BusinessRegistryOutput["status"],
          provider: cached.provider,
          providerMode: "DEVELOPMENT_MOCK",
          dataSource: cached.dataSource,
          publicFacts,
          summary: `Served from Orteyo intelligent registry cache (verified ${cached.verifiedAt.toISOString()}).`,
        },
        servedFromCache: true,
        cacheId: cached.id,
        costCents: 0,
        costSavedCents: DEFAULT_BUSINESS_LOOKUP_COST_CENTS,
      };
    }
  }

  const fresh = await runBusinessRegistryLookup({
    companyName: params.companyName,
    registrationNumber: params.registrationNumber,
    country: params.country,
    address: params.address,
    businessType: params.businessType,
  });

  if (fresh.status === "NOT_CONFIGURED") {
    return {
      result: fresh,
      servedFromCache: false,
      cacheId: null,
      costCents: 0,
      costSavedCents: 0,
    };
  }

  const expiresAt = new Date(Date.now() + Math.max(1, params.cacheTtlHours) * 60 * 60 * 1000);

  const upserted = await prisma.verificationCache.upsert({
    where: { cacheKey },
    create: {
      cacheKey,
      companyIdentifier: params.registrationNumber.trim().toUpperCase(),
      companyName: fresh.publicFacts.registeredName,
      country: params.country.trim().toUpperCase(),
      provider: fresh.provider,
      dataSource: fresh.dataSource,
      resultStatus: fresh.status,
      publicFactsJson: JSON.stringify(fresh.publicFacts),
      verifiedAt: now,
      expiresAt,
      hitCount: 0,
      costSavedCents: 0,
    },
    update: {
      companyName: fresh.publicFacts.registeredName,
      provider: fresh.provider,
      dataSource: fresh.dataSource,
      resultStatus: fresh.status,
      publicFactsJson: JSON.stringify(fresh.publicFacts),
      verifiedAt: now,
      expiresAt,
      invalidatedAt: null,
    },
  });

  return {
    result: fresh,
    servedFromCache: false,
    cacheId: upserted.id,
    costCents: DEFAULT_BUSINESS_LOOKUP_COST_CENTS,
    costSavedCents: 0,
  };
}

export async function invalidateBusinessCache(cacheId: string) {
  return prisma.verificationCache.update({
    where: { id: cacheId },
    data: { invalidatedAt: new Date() },
  });
}
