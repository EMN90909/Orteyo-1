import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";

export function parse32ByteSecret(raw: string | undefined, name: string): Buffer {
  if (!raw) {
    throw new Error(`${name} is required. Configure a random 32-byte secret as 64-character hex or canonical base64.`);
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  const decoded = Buffer.from(raw, "base64");
  if (decoded.length === 32 && decoded.toString("base64") === raw) return decoded;
  throw new Error(`${name} must be exactly 32 bytes encoded as 64-character hex or canonical base64.`);
}

function getEncryptionKey(): Buffer {
  const raw = process.env.ORTEYO_ENCRYPTION_KEY;
  return parse32ByteSecret(raw, "ORTEYO_ENCRYPTION_KEY");
}

export function validateProductionSecrets(): void {
  try {
    parse32ByteSecret(process.env.ORTEYO_ENCRYPTION_KEY, "ORTEYO_ENCRYPTION_KEY");
    parse32ByteSecret(process.env.ORTEYO_SESSION_SECRET, "ORTEYO_SESSION_SECRET");
  } catch (error) {
    throw new Error(`Production startup blocked: ${error instanceof Error ? error.message : "Required secrets are invalid."}`);
  }
}

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function generateReference(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(10).toString("hex")}`;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuffer = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derived);
}

export function encryptBuffer(plaintext: Buffer): {
  ciphertext: Buffer;
  iv: string;
  tag: string;
} {
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext,
    iv: iv.toString("hex"),
    tag: tag.toString("hex"),
  };
}

export function decryptBuffer(ciphertext: Buffer, ivHex: string, tagHex: string): Buffer {
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function encryptText(plaintext: string): string {
  const { ciphertext, iv, tag } = encryptBuffer(Buffer.from(plaintext, "utf8"));
  return `${iv}:${tag}:${ciphertext.toString("base64")}`;
}

export function decryptText(payload: string): string {
  const [iv, tag, dataB64] = payload.split(":");
  if (!iv || !tag || !dataB64) {
    throw new Error("Invalid encrypted payload format");
  }
  const buf = decryptBuffer(Buffer.from(dataB64, "base64"), iv, tag);
  return buf.toString("utf8");
}

export function signHmacSha256(secret: string, payload: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifyHmacSha256(secret: string, payload: string, signatureHex: string): boolean {
  const expected = signHmacSha256(secret, payload);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signatureHex, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function maskSecret(value: string, visibleEnd = 4): string {
  if (value.length <= visibleEnd) return "****";
  return `${"*".repeat(Math.max(4, value.length - visibleEnd))}${value.slice(-visibleEnd)}`;
}
