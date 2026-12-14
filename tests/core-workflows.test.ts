import { describe, expect, it } from "vitest";

process.env.ORTEYO_ENCRYPTION_KEY ??= "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
process.env.ORTEYO_SESSION_SECRET ??= "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";
import {
  decryptBuffer,
  decryptText,
  encryptBuffer,
  encryptText,
  hashPassword,
  signHmacSha256,
  validateProductionSecrets,
  verifyHmacSha256,
  verifyPassword,
} from "@/lib/crypto";
import { hasPermission, resolveProjectRole } from "@/lib/auth";
import {
  createShortLivedDocumentToken,
  validateUploadFile,
  verifyShortLivedDocumentToken,
} from "@/lib/storage/adapter";
import {
  runDocumentAuthenticityCheck,
  runFaceAndLivenessCheck,
} from "@/lib/providers/verification";
import { buildBusinessCacheKey } from "@/lib/services/verification-cache";
import { buildAuthEmailHtml } from "@/lib/services/email";

describe("Orteyo Cryptography & Security", () => {
  it("fails closed when required cryptographic secrets are missing or malformed", () => {
    const encryptionKey = process.env.ORTEYO_ENCRYPTION_KEY;
    const sessionSecret = process.env.ORTEYO_SESSION_SECRET;
    try {
      delete process.env.ORTEYO_ENCRYPTION_KEY;
      expect(() => encryptText("sensitive")).toThrow(/ORTEYO_ENCRYPTION_KEY is required/);
      process.env.ORTEYO_ENCRYPTION_KEY = "not-a-key";
      expect(() => encryptText("sensitive")).toThrow(/exactly 32 bytes/);
      expect(() => validateProductionSecrets()).toThrow(/Production startup blocked/);
    } finally {
      process.env.ORTEYO_ENCRYPTION_KEY = encryptionKey;
      process.env.ORTEYO_SESSION_SECRET = sessionSecret;
    }
  });

  it("hashes and verifies passwords with scrypt", () => {
    const hash = hashPassword("OrteyoStrong!2026");
    expect(verifyPassword("OrteyoStrong!2026", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("encrypts and decrypts text and buffers with AES-256-GCM", () => {
    const secret = "whsec_test_secret_123";
    const encrypted = encryptText(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptText(encrypted)).toBe(secret);

    const buf = Buffer.from("identity-document-bytes");
    const { ciphertext, iv, tag } = encryptBuffer(buf);
    expect(decryptBuffer(ciphertext, iv, tag).toString("utf8")).toBe("identity-document-bytes");
  });

  it("accepts Render-generated canonical base64 32-byte secrets", () => {
    const encryptionKey = process.env.ORTEYO_ENCRYPTION_KEY;
    const sessionSecret = process.env.ORTEYO_SESSION_SECRET;
    process.env.ORTEYO_ENCRYPTION_KEY = Buffer.alloc(32, 19).toString("base64");
    process.env.ORTEYO_SESSION_SECRET = Buffer.alloc(32, 23).toString("base64");
    try {
      validateProductionSecrets();
      const payload = encryptText("base64 configured");
      expect(decryptText(payload)).toBe("base64 configured");
      const token = createShortLivedDocumentToken("doc_1", "org_1", "project_1");
      expect(verifyShortLivedDocumentToken(token).valid).toBe(true);
    } finally {
      process.env.ORTEYO_ENCRYPTION_KEY = encryptionKey;
      process.env.ORTEYO_SESSION_SECRET = sessionSecret;
    }
  });

  it("signs and verifies HMAC-SHA256 webhook payloads", () => {
    const sig = signHmacSha256("whsec_123", "1700000000.{\"ok\":true}");
    expect(verifyHmacSha256("whsec_123", "1700000000.{\"ok\":true}", sig)).toBe(true);
    expect(verifyHmacSha256("whsec_wrong", "1700000000.{\"ok\":true}", sig)).toBe(false);
  });
});

describe("RBAC Permissions", () => {
  it("enforces role hierarchy accurately", () => {
    expect(hasPermission("OWNER", "team:manage")).toBe(true);
    expect(hasPermission("DEVELOPER", "api_keys:write")).toBe(true);
    expect(hasPermission("DEVELOPER", "team:manage")).toBe(false);
    expect(hasPermission("ANALYST", "verifications:review")).toBe(true);
    expect(hasPermission("VIEWER", "verifications:write")).toBe(false);
  });

  it("caps active project permissions at both organization and project roles", () => {
    expect(resolveProjectRole("OWNER", "VIEWER")).toBe("VIEWER");
    expect(resolveProjectRole("DEVELOPER", "OWNER")).toBe("DEVELOPER");
    expect(resolveProjectRole("ADMIN", null)).toBe("ADMIN");
  });
});

describe("Transactional email content", () => {
  it("escapes untrusted names and link text in auth emails", () => {
    const html = buildAuthEmailHtml("EMAIL_VERIFICATION", "<img src=x onerror=alert(1)>", "https://orteyo.test/auth/verify-email?token=abc&next=x");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
    expect(html).toContain("&amp;next=x");
  });
});

describe("Secure Document Storage", () => {
  it("validates allowed MIME types and size limits", () => {
    expect(validateUploadFile("image/jpeg", 1024).valid).toBe(true);
    expect(validateUploadFile("application/pdf", 50000).valid).toBe(true);
    expect(validateUploadFile("application/x-msdownload", 1024).valid).toBe(false);
    expect(validateUploadFile("image/png", 20 * 1024 * 1024).valid).toBe(false);
  });

  it("issues and verifies short-lived document tokens", () => {
    const token = createShortLivedDocumentToken("doc_1", "org_1", "project_1", 60);
    const verified = verifyShortLivedDocumentToken(token);
    expect(verified.valid).toBe(true);
    expect(verified.documentId).toBe("doc_1");
    expect(verified.organizationId).toBe("org_1");
    expect(verified.projectId).toBe("project_1");
  });
});

describe("Verification Provider Integrity", () => {
  it("never permits development mock success in production", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousMockFlag = process.env.ORTEYO_ALLOW_DEV_MOCK;
    const previousProvider = process.env.DOCUMENT_VERIFICATION_PROVIDER;
    Reflect.set(process.env, "NODE_ENV", "production");
    process.env.ORTEYO_ALLOW_DEV_MOCK = "true";
    process.env.DOCUMENT_VERIFICATION_PROVIDER = "dev_mock";
    try {
      const result = await runDocumentAuthenticityCheck({
        documentType: "PASSPORT",
        extractedExpiryDate: "2031-01-01",
      });
      expect(result.status).toBe("NOT_CONFIGURED");
      expect(result.providerMode).toBe("NOT_CONFIGURED");
    } finally {
      Reflect.set(process.env, "NODE_ENV", previousNodeEnv);
      process.env.ORTEYO_ALLOW_DEV_MOCK = previousMockFlag;
      process.env.DOCUMENT_VERIFICATION_PROVIDER = previousProvider;
    }
  });

  it("flags expired or tampered documents even if OCR succeeded", async () => {
    process.env.ORTEYO_ALLOW_DEV_MOCK = "true";
    process.env.DOCUMENT_VERIFICATION_PROVIDER = "dev_mock";

    const expired = await runDocumentAuthenticityCheck({
      documentType: "PASSPORT",
      extractedExpiryDate: "2020-01-01",
    });
    expect(expired.status).toBe("FAILED");
    expect(expired.riskIndicators).toContain("document_expired");

    const tampered = await runDocumentAuthenticityCheck({
      documentType: "NATIONAL_ID",
      extractedExpiryDate: "2032-01-01",
      simulateTampered: true,
    });
    expect(tampered.status).toBe("FAILED");
    expect(tampered.riskIndicators).toContain("suspected_digital_manipulation");
  });

  it("rejects static image uploads for liveness verification", async () => {
    process.env.ORTEYO_ALLOW_DEV_MOCK = "true";
    process.env.FACE_LIVENESS_PROVIDER = "dev_mock";

    const res = await runFaceAndLivenessCheck({
      hasLiveSelfie: true,
      captureMethod: "STATIC_UPLOAD",
    });
    expect(res.liveness.status).toBe("FAILED");
    expect(res.liveness.spoofDetected).toBe(true);
  });

  it("normalizes business cache keys consistently", () => {
    const k1 = buildBusinessCacheKey("ke", "pvt-2021-88412");
    const k2 = buildBusinessCacheKey("KE", "PVT-2021-88412");
    expect(k1).toBe(k2);
  });
});
