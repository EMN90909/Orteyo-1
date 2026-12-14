export type ProviderMode = "PRODUCTION" | "DEVELOPMENT_MOCK" | "NOT_CONFIGURED";

export interface OcrExtractionOutput {
  status: "PASSED" | "FAILED" | "NEEDS_REVIEW" | "NOT_CONFIGURED";
  provider: string;
  providerMode: ProviderMode;
  confidence: number;
  extractedData: {
    fullName: string | null;
    dateOfBirth: string | null;
    documentNumber: string | null;
    expiryDate: string | null;
    nationality: string | null;
    documentType: string | null;
  };
  summary: string;
}

export interface DocumentAuthenticityOutput {
  status: "PASSED" | "FAILED" | "NEEDS_REVIEW" | "NOT_CONFIGURED";
  provider: string;
  providerMode: ProviderMode;
  confidence: number;
  checks: {
    documentValid: boolean;
    notExpired: boolean;
    imageQualityAcceptable: boolean;
    noManipulationDetected: boolean;
    dataConsistent: boolean;
  };
  riskIndicators: string[];
  summary: string;
}

export interface FaceMatchOutput {
  status: "PASSED" | "FAILED" | "NEEDS_REVIEW" | "SKIPPED" | "NOT_CONFIGURED";
  provider: string;
  providerMode: ProviderMode;
  similarityScore: number;
  summary: string;
}

export interface LivenessOutput {
  status: "PASSED" | "FAILED" | "NEEDS_REVIEW" | "SKIPPED" | "NOT_CONFIGURED";
  provider: string;
  providerMode: ProviderMode;
  livenessScore: number;
  spoofDetected: boolean;
  summary: string;
}

export interface BusinessRegistryOutput {
  status: "VERIFIED" | "REJECTED" | "NEEDS_REVIEW" | "NOT_CONFIGURED";
  provider: string;
  providerMode: ProviderMode;
  dataSource: string;
  publicFacts: {
    registeredName: string;
    registrationNumber: string;
    country: string;
    registrationStatus: string;
    incorporationDate: string | null;
    registeredAddress: string | null;
    companyType: string | null;
    officers: Array<{ name: string; role: string; appointedOn?: string }>;
  };
  summary: string;
}

function isDevMockAllowed(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.ORTEYO_ALLOW_DEV_MOCK === "true";
}

export async function runOcrExtraction(params: {
  documentType: string;
  fullNameHint?: string;
  dateOfBirthHint?: string;
  documentNumberHint?: string;
  nationalityHint?: string;
  expiryDateHint?: string;
  fileSizeBytes?: number;
}): Promise<OcrExtractionOutput> {
  const configuredProvider = process.env.DOCUMENT_VERIFICATION_PROVIDER || "dev_mock";

  if (configuredProvider === "dev_mock") {
    if (!isDevMockAllowed()) {
      return {
        status: "NOT_CONFIGURED",
        provider: "unconfigured",
        providerMode: "NOT_CONFIGURED",
        confidence: 0,
        extractedData: {
          fullName: null,
          dateOfBirth: null,
          documentNumber: null,
          expiryDate: null,
          nationality: null,
          documentType: params.documentType,
        },
        summary: "No OCR provider configured and development mock mode is disabled.",
      };
    }

    return {
      status: "PASSED",
      provider: "orteyo-ocr-dev-mock",
      providerMode: "DEVELOPMENT_MOCK",
      confidence: 0.96,
      extractedData: {
        fullName: params.fullNameHint || "Amina Wanjiku Kamau",
        dateOfBirth: params.dateOfBirthHint || "1994-05-18",
        documentNumber: params.documentNumberHint || "KE-34892014",
        expiryDate: params.expiryDateHint || "2030-08-22",
        nationality: params.nationalityHint || "KE",
        documentType: params.documentType,
      },
      summary:
        "OCR extracted structured identity fields (Development Mock). Note: OCR extraction alone does not verify document authenticity.",
    };
  }

  return {
    status: "NOT_CONFIGURED",
    provider: configuredProvider,
    providerMode: "NOT_CONFIGURED",
    confidence: 0,
    extractedData: {
      fullName: null,
      dateOfBirth: null,
      documentNumber: null,
      expiryDate: null,
      nationality: null,
      documentType: params.documentType,
    },
    summary: `Provider '${configuredProvider}' requires live API credentials in Integrations.`,
  };
}

export async function runDocumentAuthenticityCheck(params: {
  documentType: string;
  extractedExpiryDate: string | null;
  fileSizeBytes?: number;
  simulateTampered?: boolean;
}): Promise<DocumentAuthenticityOutput> {
  const configuredProvider = process.env.DOCUMENT_VERIFICATION_PROVIDER || "dev_mock";

  if (configuredProvider === "dev_mock") {
    if (!isDevMockAllowed()) {
      return {
        status: "NOT_CONFIGURED",
        provider: "unconfigured",
        providerMode: "NOT_CONFIGURED",
        confidence: 0,
        checks: {
          documentValid: false,
          notExpired: false,
          imageQualityAcceptable: false,
          noManipulationDetected: false,
          dataConsistent: false,
        },
        riskIndicators: ["provider_not_configured"],
        summary: "Document authenticity provider is not configured.",
      };
    }

    const isExpired = params.extractedExpiryDate
      ? new Date(params.extractedExpiryDate) < new Date()
      : false;
    const lowQuality = (params.fileSizeBytes ?? 50000) < 2048;
    const tampered = Boolean(params.simulateTampered);

    const riskIndicators: string[] = [];
    if (isExpired) riskIndicators.push("document_expired");
    if (lowQuality) riskIndicators.push("low_image_resolution");
    if (tampered) riskIndicators.push("suspected_digital_manipulation");

    const passed = !isExpired && !lowQuality && !tampered;
    const status = tampered || isExpired ? "FAILED" : lowQuality ? "NEEDS_REVIEW" : "PASSED";

    return {
      status,
      provider: "orteyo-doc-auth-dev-mock",
      providerMode: "DEVELOPMENT_MOCK",
      confidence: passed ? 0.94 : 0.41,
      checks: {
        documentValid: !tampered,
        notExpired: !isExpired,
        imageQualityAcceptable: !lowQuality,
        noManipulationDetected: !tampered,
        dataConsistent: !tampered,
      },
      riskIndicators,
      summary: passed
        ? "Document authenticity checks passed (Development Mock)."
        : `Document authenticity flagged: ${riskIndicators.join(", ")} (Development Mock).`,
    };
  }

  return {
    status: "NOT_CONFIGURED",
    provider: configuredProvider,
    providerMode: "NOT_CONFIGURED",
    confidence: 0,
    checks: {
      documentValid: false,
      notExpired: false,
      imageQualityAcceptable: false,
      noManipulationDetected: false,
      dataConsistent: false,
    },
    riskIndicators: ["provider_not_configured"],
    summary: `Document authenticity provider '${configuredProvider}' is not connected.`,
  };
}

export async function runFaceAndLivenessCheck(params: {
  hasLiveSelfie: boolean;
  captureMethod: "LIVE_CAMERA" | "STATIC_UPLOAD" | "NONE";
  livenessChallengePassed?: boolean;
  simulateMismatch?: boolean;
  simulateSpoof?: boolean;
}): Promise<{ faceMatch: FaceMatchOutput; liveness: LivenessOutput }> {
  const configuredProvider = process.env.FACE_LIVENESS_PROVIDER || "dev_mock";

  if (!params.hasLiveSelfie || params.captureMethod === "NONE") {
    return {
      faceMatch: {
        status: "SKIPPED",
        provider: configuredProvider,
        providerMode: isDevMockAllowed() ? "DEVELOPMENT_MOCK" : "NOT_CONFIGURED",
        similarityScore: 0,
        summary: "No selfie provided for face comparison.",
      },
      liveness: {
        status: "SKIPPED",
        provider: configuredProvider,
        providerMode: isDevMockAllowed() ? "DEVELOPMENT_MOCK" : "NOT_CONFIGURED",
        livenessScore: 0,
        spoofDetected: false,
        summary: "Liveness check skipped because no live capture was submitted.",
      },
    };
  }

  // Never allow a static uploaded image to pass liveness verification
  if (params.captureMethod === "STATIC_UPLOAD") {
    return {
      faceMatch: {
        status: "NEEDS_REVIEW",
        provider: "orteyo-biometrics-dev-mock",
        providerMode: isDevMockAllowed() ? "DEVELOPMENT_MOCK" : "NOT_CONFIGURED",
        similarityScore: 0.78,
        summary: "Static image compared against ID portrait; requires manual review.",
      },
      liveness: {
        status: "FAILED",
        provider: "orteyo-liveness-guard",
        providerMode: isDevMockAllowed() ? "DEVELOPMENT_MOCK" : "NOT_CONFIGURED",
        livenessScore: 0.12,
        spoofDetected: true,
        summary:
          "Liveness rejected: static file uploads cannot satisfy live camera liveness verification.",
      },
    };
  }

  if (configuredProvider === "dev_mock" && isDevMockAllowed()) {
    const facePassed = !params.simulateMismatch;
    const livenessPassed = !params.simulateSpoof && params.livenessChallengePassed !== false;

    return {
      faceMatch: {
        status: facePassed ? "PASSED" : "FAILED",
        provider: "orteyo-face-match-dev-mock",
        providerMode: "DEVELOPMENT_MOCK",
        similarityScore: facePassed ? 0.96 : 0.34,
        summary: facePassed
          ? "Selfie portrait matches document photograph (Development Mock)."
          : "Face similarity below threshold (Development Mock).",
      },
      liveness: {
        status: livenessPassed ? "PASSED" : "FAILED",
        provider: "orteyo-liveness-dev-mock",
        providerMode: "DEVELOPMENT_MOCK",
        livenessScore: livenessPassed ? 0.98 : 0.19,
        spoofDetected: !livenessPassed,
        summary: livenessPassed
          ? "Live camera liveness challenge verified (Development Mock)."
          : "Potential presentation attack / spoof detected (Development Mock).",
      },
    };
  }

  return {
    faceMatch: {
      status: "NOT_CONFIGURED",
      provider: configuredProvider,
      providerMode: "NOT_CONFIGURED",
      similarityScore: 0,
      summary: `Face matching provider '${configuredProvider}' is not configured.`,
    },
    liveness: {
      status: "NOT_CONFIGURED",
      provider: configuredProvider,
      providerMode: "NOT_CONFIGURED",
      livenessScore: 0,
      spoofDetected: false,
      summary: `Liveness provider '${configuredProvider}' is not configured.`,
    },
  };
}

export async function runBusinessRegistryLookup(params: {
  companyName: string;
  registrationNumber: string;
  country: string;
  address?: string;
  businessType?: string;
}): Promise<BusinessRegistryOutput> {
  const configuredProvider = process.env.BUSINESS_REGISTRY_PROVIDER || "dev_mock";

  if (configuredProvider === "dev_mock") {
    if (!isDevMockAllowed()) {
      return {
        status: "NOT_CONFIGURED",
        provider: "unconfigured",
        providerMode: "NOT_CONFIGURED",
        dataSource: "none",
        publicFacts: {
          registeredName: params.companyName,
          registrationNumber: params.registrationNumber,
          country: params.country,
          registrationStatus: "UNKNOWN",
          incorporationDate: null,
          registeredAddress: params.address ?? null,
          companyType: params.businessType ?? null,
          officers: [],
        },
        summary: "Business registry provider is not configured.",
      };
    }

    const normalizedReg = params.registrationNumber.trim().toUpperCase();
    const isRejected = normalizedReg.includes("INVALID") || normalizedReg.includes("STRUCK");
    const needsReview = normalizedReg.includes("REVIEW");

    return {
      status: isRejected ? "REJECTED" : needsReview ? "NEEDS_REVIEW" : "VERIFIED",
      provider: "orteyo-registry-dev-mock",
      providerMode: "DEVELOPMENT_MOCK",
      dataSource: `${params.country.toUpperCase()} Corporate Registry (Development Mock)`,
      publicFacts: {
        registeredName: params.companyName.trim(),
        registrationNumber: normalizedReg,
        country: params.country.toUpperCase(),
        registrationStatus: isRejected ? "DISSOLVED" : "ACTIVE",
        incorporationDate: "2021-03-14",
        registeredAddress: params.address || "Westlands Commercial Centre, Nairobi",
        companyType: params.businessType || "Private Limited Company",
        officers: [
          { name: "Grace Muthoni Njoroge", role: "Managing Director", appointedOn: "2021-03-14" },
          { name: "David Ochieng Otieno", role: "Company Secretary", appointedOn: "2021-03-14" },
        ],
      },
      summary: isRejected
        ? "Company registration appears dissolved or invalid (Development Mock)."
        : "Active corporate registration confirmed (Development Mock).",
    };
  }

  return {
    status: "NOT_CONFIGURED",
    provider: configuredProvider,
    providerMode: "NOT_CONFIGURED",
    dataSource: configuredProvider,
    publicFacts: {
      registeredName: params.companyName,
      registrationNumber: params.registrationNumber,
      country: params.country,
      registrationStatus: "UNKNOWN",
      incorporationDate: null,
      registeredAddress: params.address ?? null,
      companyType: params.businessType ?? null,
      officers: [],
    },
    summary: `Business registry provider '${configuredProvider}' requires API credentials.`,
  };
}
