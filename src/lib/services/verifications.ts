import { prisma } from "@/lib/prisma";
import { generateReference } from "@/lib/crypto";
import { writeAuditLog } from "@/lib/auth";
import {
  runDocumentAuthenticityCheck,
  runFaceAndLivenessCheck,
  runOcrExtraction,
} from "@/lib/providers/verification";
import { verifyBusinessWithCache } from "@/lib/services/verification-cache";
import {
  calculateVerificationCharge,
  recordVerificationTransaction,
} from "@/lib/services/billing";
import { dispatchWebhookEvent } from "@/lib/services/webhooks";
import { storeEncryptedDocument } from "@/lib/storage/adapter";

export interface IndividualVerificationInput {
  organizationId: string;
  projectId?: string | null;
  environment?: "DEVELOPMENT" | "PRODUCTION";
  flowId?: string;
  externalRef?: string;
  fullName: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  nationality?: string;
  documentType: "PASSPORT" | "NATIONAL_ID" | "DRIVING_LICENCE" | "OTHER";
  documentNumber?: string;
  expiryDate?: string;
  documentFile?: {
    fileName: string;
    mimeType: string;
    buffer: Buffer;
  };
  selfieCaptureMethod?: "LIVE_CAMERA" | "STATIC_UPLOAD" | "NONE";
  selfieFile?: {
    fileName: string;
    mimeType: string;
    buffer: Buffer;
  };
  livenessChallengePassed?: boolean;
  simulateTampered?: boolean;
  simulateMismatch?: boolean;
  simulateSpoof?: boolean;
  actorUserId?: string;
}

export async function executeIndividualVerification(input: IndividualVerificationInput) {
  const startedAt = Date.now();
  const org = await prisma.organization.findUnique({
    where: { id: input.organizationId },
  });
  if (!org) throw new Error("Organization not found.");
  if (input.flowId && !(await prisma.verificationFlow.findFirst({ where: { id: input.flowId, organizationId: org.id, projectId: input.projectId ?? null } }))) throw new Error("Workflow is not available in this project.");

  const environment = input.environment ?? (org.defaultEnvironment as "DEVELOPMENT" | "PRODUCTION");
  const reference = generateReference("ver");

  const individual = await prisma.individual.create({
    data: {
      organizationId: org.id,
      projectId: input.projectId ?? null,
      externalRef: input.externalRef ?? null,
      fullName: input.fullName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      dateOfBirth: input.dateOfBirth ?? null,
      nationality: input.nationality ?? null,
      documentType: input.documentType,
      documentNumber: input.documentNumber ?? null,
      status: "PROCESSING",
    },
  });

  const verification = await prisma.verification.create({
    data: {
      reference,
      organizationId: org.id,
      projectId: input.projectId ?? null,
      environment,
      type: "INDIVIDUAL",
      status: "PROCESSING",
      individualId: individual.id,
      flowId: input.flowId ?? null,
      providerMode: process.env.DOCUMENT_VERIFICATION_PROVIDER === "dev_mock" ? "DEVELOPMENT_MOCK" : "PRODUCTION",
    },
  });

  await dispatchWebhookEvent(org.id, "verification.created", {
    verification_id: verification.id,
    reference: verification.reference,
    type: "INDIVIDUAL",
    status: "PROCESSING",
  }, input.projectId);

  if (input.documentFile) {
    await storeEncryptedDocument({
      organizationId: org.id,
      verificationId: verification.id,
      kind: input.documentType === "PASSPORT" ? "PASSPORT" : "ID_FRONT",
      fileName: input.documentFile.fileName,
      mimeType: input.documentFile.mimeType,
      buffer: input.documentFile.buffer,
      retentionDays: org.retentionDays,
    });
  }

  if (input.selfieFile) {
    await storeEncryptedDocument({
      organizationId: org.id,
      verificationId: verification.id,
      kind: "SELFIE",
      fileName: input.selfieFile.fileName,
      mimeType: input.selfieFile.mimeType,
      buffer: input.selfieFile.buffer,
      retentionDays: org.retentionDays,
    });
  }

  // Step 2: OCR extraction (kept separate from authenticity)
  const ocr = await runOcrExtraction({
    documentType: input.documentType,
    fullNameHint: input.fullName,
    dateOfBirthHint: input.dateOfBirth,
    documentNumberHint: input.documentNumber,
    nationalityHint: input.nationality,
    expiryDateHint: input.expiryDate,
    fileSizeBytes: input.documentFile?.buffer.byteLength,
  });

  await prisma.verificationResult.create({
    data: {
      verificationId: verification.id,
      category: "OCR",
      status: ocr.status,
      provider: ocr.provider,
      providerMode: ocr.providerMode,
      confidence: ocr.confidence,
      extractedDataJson: JSON.stringify(ocr.extractedData),
      summary: ocr.summary,
    },
  });

  // Step 3: Document authenticity check
  const docAuth = await runDocumentAuthenticityCheck({
    documentType: input.documentType,
    extractedExpiryDate: ocr.extractedData.expiryDate,
    fileSizeBytes: input.documentFile?.buffer.byteLength,
    simulateTampered: input.simulateTampered,
  });

  await prisma.verificationResult.create({
    data: {
      verificationId: verification.id,
      category: "DOCUMENT_AUTHENTICITY",
      status: docAuth.status,
      provider: docAuth.provider,
      providerMode: docAuth.providerMode,
      confidence: docAuth.confidence,
      checksJson: JSON.stringify(docAuth.checks),
      summary: docAuth.summary,
    },
  });

  // Step 4: Face matching + Liveness verification
  const captureMethod = input.selfieCaptureMethod ?? (input.selfieFile ? "LIVE_CAMERA" : "NONE");
  const { faceMatch, liveness } = await runFaceAndLivenessCheck({
    hasLiveSelfie: captureMethod !== "NONE",
    captureMethod,
    livenessChallengePassed: input.livenessChallengePassed,
    simulateMismatch: input.simulateMismatch,
    simulateSpoof: input.simulateSpoof,
  });

  await prisma.verificationResult.create({
    data: {
      verificationId: verification.id,
      category: "FACE_MATCH",
      status: faceMatch.status,
      provider: faceMatch.provider,
      providerMode: faceMatch.providerMode,
      confidence: faceMatch.similarityScore,
      summary: faceMatch.summary,
    },
  });

  await prisma.verificationResult.create({
    data: {
      verificationId: verification.id,
      category: "LIVENESS",
      status: liveness.status,
      provider: liveness.provider,
      providerMode: liveness.providerMode,
      confidence: liveness.livenessScore,
      checksJson: JSON.stringify({ spoofDetected: liveness.spoofDetected }),
      summary: liveness.summary,
    },
  });

  // Step 5: Compute overall status & risk score
  const riskIndicators = [...docAuth.riskIndicators];
  if (faceMatch.status === "FAILED") riskIndicators.push("face_mismatch");
  if (liveness.status === "FAILED") riskIndicators.push("liveness_failed");
  if (ocr.status === "NOT_CONFIGURED" || docAuth.status === "NOT_CONFIGURED") {
    riskIndicators.push("provider_not_configured");
  }

  let finalStatus: "VERIFIED" | "REJECTED" | "NEEDS_REVIEW" | "PENDING" = "VERIFIED";
  if (
    docAuth.status === "FAILED" ||
    faceMatch.status === "FAILED" ||
    liveness.status === "FAILED"
  ) {
    finalStatus = "REJECTED";
  } else if (
    docAuth.status === "NEEDS_REVIEW" ||
    faceMatch.status === "NEEDS_REVIEW" ||
    liveness.status === "NEEDS_REVIEW" ||
    docAuth.status === "NOT_CONFIGURED"
  ) {
    finalStatus = "NEEDS_REVIEW";
  }

  const riskScore =
    finalStatus === "REJECTED" ? 82 : finalStatus === "NEEDS_REVIEW" ? 48 : 8;

  const charge = await calculateVerificationCharge({
    organizationId: org.id,
    type: "INDIVIDUAL",
    includeLiveness: captureMethod === "LIVE_CAMERA",
    includeOcr: true,
  });

  const processingTimeMs = Math.max(120, Date.now() - startedAt);

  const updatedVerification = await prisma.verification.update({
    where: { id: verification.id },
    data: {
      status: finalStatus,
      providerName: docAuth.provider,
      providerMode: docAuth.providerMode,
      riskScore,
      riskIndicatorsJson: JSON.stringify(riskIndicators),
      costCents: charge.baseCostCents,
      chargedCents: charge.customerChargeCents,
      currency: charge.currency,
      processingTimeMs,
      completedAt: finalStatus === "VERIFIED" || finalStatus === "REJECTED" ? new Date() : null,
    },
    include: {
      individual: true,
      results: true,
      documents: true,
    },
  });

  await prisma.individual.update({
    where: { id: individual.id },
    data: {
      status: finalStatus,
      dateOfBirth: ocr.extractedData.dateOfBirth ?? input.dateOfBirth ?? null,
      nationality: ocr.extractedData.nationality ?? input.nationality ?? null,
      documentNumber: ocr.extractedData.documentNumber ?? input.documentNumber ?? null,
    },
  });

  await recordVerificationTransaction({
    organizationId: org.id,
    verificationId: verification.id,
    charge,
  });

  await prisma.usageRecord.create({
    data: {
      organizationId: org.id,
      environment,
      metricType: "INDIVIDUAL_VERIFICATION",
      quantity: 1,
      costCents: charge.baseCostCents,
    },
  });

  await writeAuditLog({
    organizationId: org.id,
    userId: input.actorUserId ?? null,
    actorType: input.actorUserId ? "USER" : "API_KEY",
    action: "verification.individual.executed",
    resourceType: "Verification",
    resourceId: verification.id,
    metadata: { status: finalStatus, reference: verification.reference },
  });

  if (finalStatus === "VERIFIED") {
    await dispatchWebhookEvent(org.id, "verification.completed", {
      verification_id: verification.id,
      reference: verification.reference,
      status: finalStatus,
    }, input.projectId);
    await dispatchWebhookEvent(org.id, "individual.verified", {
      individual_id: individual.id,
      verification_id: verification.id,
      reference: verification.reference,
    }, input.projectId);
  } else if (finalStatus === "REJECTED") {
    await dispatchWebhookEvent(org.id, "verification.failed", {
      verification_id: verification.id,
      reference: verification.reference,
      status: finalStatus,
      risk_indicators: riskIndicators,
    }, input.projectId);
  } else {
    await dispatchWebhookEvent(org.id, "verification.needs_review", {
      verification_id: verification.id,
      reference: verification.reference,
      status: finalStatus,
    }, input.projectId);
  }

  return updatedVerification;
}

export interface BusinessVerificationInput {
  organizationId: string;
  projectId?: string | null;
  environment?: "DEVELOPMENT" | "PRODUCTION";
  flowId?: string;
  externalRef?: string;
  companyName: string;
  registrationNumber: string;
  country: string;
  address?: string;
  website?: string;
  businessType?: string;
  bypassCache?: boolean;
  actorUserId?: string;
}

export async function executeBusinessVerification(input: BusinessVerificationInput) {
  const startedAt = Date.now();
  const org = await prisma.organization.findUnique({
    where: { id: input.organizationId },
  });
  if (!org) throw new Error("Organization not found.");
  if (input.flowId && !(await prisma.verificationFlow.findFirst({ where: { id: input.flowId, organizationId: org.id, projectId: input.projectId ?? null } }))) throw new Error("Workflow is not available in this project.");

  const environment = input.environment ?? (org.defaultEnvironment as "DEVELOPMENT" | "PRODUCTION");
  const reference = generateReference("ver");

  const business = await prisma.business.create({
    data: {
      organizationId: org.id,
      projectId: input.projectId ?? null,
      externalRef: input.externalRef ?? null,
      companyName: input.companyName,
      registrationNumber: input.registrationNumber,
      country: input.country.toUpperCase(),
      address: input.address ?? null,
      website: input.website ?? null,
      businessType: input.businessType ?? null,
      status: "PROCESSING",
    },
  });

  const verification = await prisma.verification.create({
    data: {
      reference,
      organizationId: org.id,
      projectId: input.projectId ?? null,
      environment,
      type: "BUSINESS",
      status: "PROCESSING",
      businessId: business.id,
      flowId: input.flowId ?? null,
    },
  });

  await dispatchWebhookEvent(org.id, "verification.created", {
    verification_id: verification.id,
    reference: verification.reference,
    type: "BUSINESS",
    status: "PROCESSING",
  }, input.projectId);

  const cachedLookup = await verifyBusinessWithCache({
    country: input.country,
    registrationNumber: input.registrationNumber,
    companyName: input.companyName,
    address: input.address,
    businessType: input.businessType,
    cacheTtlHours: org.cacheTtlHours,
    bypassCache: input.bypassCache,
  });

  const finalStatus =
    cachedLookup.result.status === "NOT_CONFIGURED"
      ? "NEEDS_REVIEW"
      : cachedLookup.result.status;

  await prisma.verificationResult.create({
    data: {
      verificationId: verification.id,
      category: "BUSINESS_REGISTRY",
      status:
        finalStatus === "VERIFIED"
          ? "PASSED"
          : finalStatus === "REJECTED"
          ? "FAILED"
          : finalStatus === "NEEDS_REVIEW"
          ? "NEEDS_REVIEW"
          : "NOT_CONFIGURED",
      provider: cachedLookup.result.provider,
      providerMode: cachedLookup.result.providerMode,
      confidence: finalStatus === "VERIFIED" ? 0.97 : 0.45,
      extractedDataJson: JSON.stringify(cachedLookup.result.publicFacts),
      summary: cachedLookup.result.summary,
    },
  });

  const charge = await calculateVerificationCharge({
    organizationId: org.id,
    type: "BUSINESS",
    servedFromCache: cachedLookup.servedFromCache,
  });

  const processingTimeMs = Math.max(80, Date.now() - startedAt);

  const updatedVerification = await prisma.verification.update({
    where: { id: verification.id },
    data: {
      status: finalStatus,
      providerName: cachedLookup.result.provider,
      providerMode: cachedLookup.result.providerMode,
      servedFromCache: cachedLookup.servedFromCache,
      cacheId: cachedLookup.cacheId,
      riskScore: finalStatus === "REJECTED" ? 78 : finalStatus === "NEEDS_REVIEW" ? 42 : 5,
      riskIndicatorsJson: JSON.stringify(
        finalStatus === "REJECTED" ? ["registry_dissolved_or_invalid"] : []
      ),
      costCents: charge.baseCostCents,
      chargedCents: charge.customerChargeCents,
      currency: charge.currency,
      processingTimeMs,
      completedAt: finalStatus === "VERIFIED" || finalStatus === "REJECTED" ? new Date() : null,
    },
    include: {
      business: true,
      results: true,
    },
  });

  await prisma.business.update({
    where: { id: business.id },
    data: {
      status: finalStatus,
      companyName: cachedLookup.result.publicFacts.registeredName,
      registrationStatus: cachedLookup.result.publicFacts.registrationStatus,
      incorporationDate: cachedLookup.result.publicFacts.incorporationDate,
      address: cachedLookup.result.publicFacts.registeredAddress ?? input.address ?? null,
      businessType: cachedLookup.result.publicFacts.companyType ?? input.businessType ?? null,
      officersJson: JSON.stringify(cachedLookup.result.publicFacts.officers ?? []),
    },
  });

  await recordVerificationTransaction({
    organizationId: org.id,
    verificationId: verification.id,
    charge,
  });

  await prisma.usageRecord.create({
    data: {
      organizationId: org.id,
      environment,
      metricType: cachedLookup.servedFromCache ? "CACHE_HIT" : "BUSINESS_VERIFICATION",
      quantity: 1,
      costCents: charge.baseCostCents,
    },
  });

  await writeAuditLog({
    organizationId: org.id,
    userId: input.actorUserId ?? null,
    actorType: input.actorUserId ? "USER" : "API_KEY",
    action: "verification.business.executed",
    resourceType: "Verification",
    resourceId: verification.id,
    metadata: {
      status: finalStatus,
      servedFromCache: cachedLookup.servedFromCache,
      costSavedCents: cachedLookup.costSavedCents,
    },
  });

  if (finalStatus === "VERIFIED") {
    await dispatchWebhookEvent(org.id, "verification.completed", {
      verification_id: verification.id,
      reference: verification.reference,
      status: finalStatus,
      served_from_cache: cachedLookup.servedFromCache,
    }, input.projectId);
    await dispatchWebhookEvent(org.id, "business.verified", {
      business_id: business.id,
      verification_id: verification.id,
      reference: verification.reference,
    }, input.projectId);
  } else if (finalStatus === "REJECTED") {
    await dispatchWebhookEvent(org.id, "verification.failed", {
      verification_id: verification.id,
      reference: verification.reference,
      status: finalStatus,
    }, input.projectId);
  } else {
    await dispatchWebhookEvent(org.id, "verification.needs_review", {
      verification_id: verification.id,
      reference: verification.reference,
      status: finalStatus,
    }, input.projectId);
  }

  return {
    verification: updatedVerification,
    servedFromCache: cachedLookup.servedFromCache,
    costSavedCents: cachedLookup.costSavedCents,
  };
}

export async function reviewVerificationDecision(params: {
  verificationId: string;
  organizationId: string;
  projectId?: string | null;
  reviewerUserId: string;
  decision: "VERIFIED" | "REJECTED";
  note: string;
}) {
  const existing = await prisma.verification.findFirst({
    where: { id: params.verificationId, organizationId: params.organizationId, ...(params.projectId !== undefined ? { projectId: params.projectId } : {}) },
  });
  if (!existing) throw new Error("Verification not found.");

  await prisma.verificationResult.create({
    data: {
      verificationId: existing.id,
      category: "MANUAL_REVIEW",
      status: params.decision === "VERIFIED" ? "PASSED" : "FAILED",
      provider: "orteyo-manual-review",
      providerMode: "PRODUCTION",
      confidence: 1,
      summary: params.note || `Manually marked ${params.decision} by reviewer.`,
    },
  });

  const updated = await prisma.verification.update({
    where: { id: existing.id },
    data: {
      status: params.decision,
      reviewerNote: params.note,
      reviewedById: params.reviewerUserId,
      reviewedAt: new Date(),
      completedAt: new Date(),
    },
  });

  if (existing.individualId) {
    await prisma.individual.update({
      where: { id: existing.individualId },
      data: { status: params.decision },
    });
  }
  if (existing.businessId) {
    await prisma.business.update({
      where: { id: existing.businessId },
      data: { status: params.decision },
    });
  }

  await writeAuditLog({
    organizationId: params.organizationId,
    userId: params.reviewerUserId,
    action: "verification.manual_review",
    resourceType: "Verification",
    resourceId: existing.id,
    metadata: { decision: params.decision, note: params.note },
  });

  await dispatchWebhookEvent(
    params.organizationId,
    params.decision === "VERIFIED" ? "verification.completed" : "verification.failed",
    {
      verification_id: existing.id,
      reference: existing.reference,
      status: params.decision,
      manual_review: true,
    },
    params.projectId
  );

  return updated;
}
