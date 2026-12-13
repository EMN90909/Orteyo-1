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
  return (
    process.env.ORTEYO_SESSION_SECRET ||
    "8f4a2e9c1b7d3f5a0e6c8d2b4f1a9e7c3d5b8a2f4e6c9d1b3a5f7e9c2d4b6a8e"
  );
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

  const storageProvider =
    process.env.STORAGE_PROVIDER === "s3" && process.env.S3_BUCKET
      ? "s3"
      : "local_encrypted";

  if (storageProvider === "local_encrypted") {
    const fullPath = path.join(getStorageDir(), safeKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, ciphertext);
  } else {
    // S3-compatible storage adapter hook: in production without AWS SDK bundled,
    // fall back to local encrypted store unless S3 presigned client is wired.
    const fullPath = path.join(getStorageDir(), safeKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, ciphertext);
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

export async function readEncryptedDocument(documentId: string, organizationId: string) {
  const doc = await prisma.verificationDocument.findFirst({
    where: {
      id: documentId,
      organizationId,
      deletedAt: null,
    },
  });

  if (!doc) {
    throw new Error("Document not found or already purged.");
  }
  if (doc.retentionExpiresAt < new Date()) {
    throw new Error("Document retention period has expired.");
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
  ttlSeconds = 120
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${documentId}:${organizationId}:${exp}`;
  const sig = signHmacSha256(getSignedUrlSecret(), payload);
  return Buffer.from(`${payload}:${sig}`).toString("base64url");
}

export function verifyShortLivedDocumentToken(token: string): {
  valid: boolean;
  documentId?: string;
  organizationId?: string;
} {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [documentId, organizationId, expStr, sig] = decoded.split(":");
    if (!documentId || !organizationId || !expStr || !sig) return { valid: false };
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
      return { valid: false };
    }
    const payload = `${documentId}:${organizationId}:${expStr}`;
    if (!verifyHmacSha256(getSignedUrlSecret(), payload, sig)) {
      return { valid: false };
    }
    return { valid: true, documentId, organizationId };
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
