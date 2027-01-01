import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

/** Derive a stable 32-byte key from ENCRYPTION_KEY. */
function encryptionKey() {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ENCRYPTION_KEY must be configured in production.");
    }
    return scryptSync("dev-insecure-encryption-key-change-me", "gymflow-enc-v1", 32);
  }
  if (process.env.NODE_ENV === "production" && !/^[a-f\d]{64}$/i.test(secret)) {
    throw new Error("ENCRYPTION_KEY must be 64 hexadecimal characters in production.");
  }
  return scryptSync(secret, "gymflow-enc-v1", 32);
}

/** AES-256-GCM encrypt a per-tenant secret. Returns null for empty input. */
export function encryptSecret(plain: string | null | undefined): string | null {
  const value = plain?.trim();
  if (!value) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const parts = payload.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  try {
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const enc = Buffer.from(parts[3], "base64url");
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Mask a secret for display: shows only the last 4 characters. */
export function maskSecret(value: string | null | undefined) {
  if (!value) return "";
  const clean = value.trim();
  if (clean.length <= 4) return "••••";
  return `••••••••${clean.slice(-4)}`;
}

/** Constant-time signature helpers (signed session tokens + webhooks). */
export function hmacHex(secret: string, data: string | Buffer) {
  return createHmac("sha256", secret).update(data).digest("hex");
}

export function safeEqual(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
