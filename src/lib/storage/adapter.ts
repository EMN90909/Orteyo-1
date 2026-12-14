import fs from "fs/promises";
import path from "path";
import {
  decryptBuffer,
  encryptBuffer,
  randomToken,
  sha256Hex,
  signHmacSha256,
  verifyHmacSha256,
} from "@/lib/crypto";
import { prisma } from "@/lib/prisma";

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface StoredObjectResult {
  storageProvider: "local_encrypted" | "s3";
  storageKey: string;
  sha256: string;
  encryptedIv: string;
  encryptedTag: string;
}

export function validateUploadFile(mimeType: string, sizeBytes: number): {
  valid: boolean;
  error?: string;
} {
  if (!ALLOWED_DOCUMENT_MIME_TYPES.includes(mimeType as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: `Unsupported file type '${mimeType}'. Allowed: JPEG, PNG, WebP, PDF.`,
    };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size must be between 1 byte and ${MAX_DOCUMENT_SIZE_BYTES / (1024 * 1024)} MB.`,
    };
  }
  return { valid: true };
}

function getStorageDir(): string {
  const dir = process.env.STORAGE_LOCAL_DIR || ".orteyo-storage";
  return path.isAbsolute(dir) ? dir : path.join(process.cwd(), dir);
}

function getSignedUrlSecret(): string {
  const secret = process.env.ORTEYO_SESSION_SECRET;
  if (!secret || !/^[0-9a-fA-F]{64}$/.test(secret)) {
    throw new Error("ORTEYO_SESSION_SECRET must be configured as a 32-byte hexadecimal secret to sign document tokens.");
  }
  return secret;
}

function getConfiguredStorageProvider(): "local_encrypted" | "s3" {
  const provider = process.env.STORAGE_PROVIDER || "local_encrypted";
  if (provider === "s3") {
    if (!process.env.S3_BUCKET || !process.env.S3_REGION || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
      throw new Error("S3 storage requires S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY.");
    }
    return "s3";
  }
  if (provider !== "local_encrypted") {
    throw new Error(`Unsupported STORAGE_PROVIDER '${provider}'.`);
  }
  if (process.env.NODE_ENV === "production" && process.env.STORAGE_LOCAL_PERSISTENT !== "true") {
    throw new Error("Encrypted local storage is disabled in production unless STORAGE_LOCAL_PERSISTENT=true is set for a persistent private volume.");
  }
  return "local_encrypted";
}

export async function storeEncryptedDocument(params: {
  organizationId: string;
  verificationId: string;
  kind: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  retentionDays: number;
}) {
  const validation = validateUploadFile(params.mimeType, params.buffer.byteLength);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const hash = sha256Hex(params.buffer);
  const { ciphertext, iv, tag } = encryptBuffer(params.buffer);
  const safeKey = `${params.organizationId}/${params.verificationId}/${randomToken(16)}.enc`;

  const storageProvider = getConfiguredStorageProvider();

  if (storageProvider === "local_encrypted") {
    const fullPath = path.join(getStorageDir(), safeKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, ciphertext);
  } else {
    throw new Error("S3 storage is configured but its object-storage adapter is not implemented.");
  }

  const retentionExpiresAt = new Date(
    Date.now() + Math.max(1, params.retentionDays) * 24 * 60 * 60 * 1000
  );

  const doc = await prisma.verificationDocument.create({
    data: {
      organizationId: params.organizationId,
      verificationId: params.verificationId,
      kind: params.kind,
      fileName: path.basename(params.fileName),
      mimeType: params.mimeType,
      sizeBytes: params.buffer.byteLength,
      sha256: hash,
      storageProvider,
      storageKey: safeKey,
      encryptedIv: iv,
      encryptedTag: tag,
      retentionExpiresAt,
    },
  });

  return doc;
}

export async function readEncryptedDocument(documentId: string, organizationId: string, projectId: string) {
  const doc = await prisma.verificationDocument.findFirst({
    where: {
      id: documentId,
      organizationId,
      deletedAt: null,
      verification: { projectId },
    },
  });

  if (!doc) {
    throw new Error("Document not found or already purged.");
  }
  if (doc.retentionExpiresAt < new Date()) {
    throw new Error("Document retention period has expired.");
  }

  if (doc.storageProvider !== "local_encrypted") {
    throw new Error("The document uses a storage provider that is not available in this runtime.");
  }
  const fullPath = path.join(getStorageDir(), doc.storageKey);
  const ciphertext = await fs.readFile(fullPath);

  if (!doc.encryptedIv || !doc.encryptedTag) {
    throw new Error("Document encryption metadata is missing.");
  }

  const plaintext = decryptBuffer(ciphertext, doc.encryptedIv, doc.encryptedTag);

  await prisma.verificationDocument.update({
    where: { id: doc.id },
    data: {
      lastAccessedAt: new Date(),
      accessCount: { increment: 1 },
    },
  });

  return { doc, plaintext };
}

export function createShortLivedDocumentToken(
  documentId: string,
  organizationId: string,
  projectId: string,
  ttlSeconds = 120
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${documentId}:${organizationId}:${projectId}:${exp}`;
  const sig = signHmacSha256(getSignedUrlSecret(), payload);
  return Buffer.from(`${payload}:${sig}`).toString("base64url");
}

export function verifyShortLivedDocumentToken(token: string): {
  valid: boolean;
  documentId?: string;
  organizationId?: string;
  projectId?: string;
} {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [documentId, organizationId, projectId, expStr, sig] = decoded.split(":");
    if (!documentId || !organizationId || !projectId || !expStr || !sig) return { valid: false };
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
      return { valid: false };
    }
    const payload = `${documentId}:${organizationId}:${projectId}:${expStr}`;
    if (!verifyHmacSha256(getSignedUrlSecret(), payload, sig)) {
      return { valid: false };
    }
    return { valid: true, documentId, organizationId, projectId };
  } catch {
    return { valid: false };
  }
}

export async function cleanupExpiredDocuments(): Promise<{
  purgedCount: number;
  errors: number;
}> {
  const now = new Date();
  const expiredDocs = await prisma.verificationDocument.findMany({
    where: {
      deletedAt: null,
      retentionExpiresAt: { lte: now },
    },
    take: 100,
  });

  let purgedCount = 0;
  let errors = 0;

  for (const doc of expiredDocs) {
    try {
      if (doc.storageProvider !== "local_encrypted") {
        errors += 1;
        continue;
      }
      const fullPath = path.join(getStorageDir(), doc.storageKey);
      await fs.unlink(fullPath).catch(() => undefined);
      await prisma.verificationDocument.update({
        where: { id: doc.id },
        data: { deletedAt: now },
      });
      purgedCount += 1;
    } catch {
      errors += 1;
    }
  }

  return { purgedCount, errors };
}
