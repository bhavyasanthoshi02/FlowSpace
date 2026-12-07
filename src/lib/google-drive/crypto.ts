import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const PAYLOAD_VERSION = "v1";

export class TokenCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenCryptoError";
  }
}

export function deriveEncryptionKey(rawKey?: string): Buffer {
  const secret = (rawKey ?? process.env.TOKEN_ENCRYPTION_KEY ?? "").trim();

  if (!secret || secret.length < 16) {
    throw new TokenCryptoError(
      "TOKEN_ENCRYPTION_KEY is missing or too short for AES-256-GCM.",
    );
  }

  // Accept exact 64-char hex (32 bytes)
  if (/^[0-9a-fA-F]{64}$/.test(secret)) {
    return Buffer.from(secret, "hex");
  }

  // Accept exact 32-byte base64
  const b64 = Buffer.from(secret, "base64");
  if (b64.length === 32 && b64.toString("base64").replace(/=+$/, "") === secret.replace(/=+$/, "")) {
    return b64;
  }

  // Fallback: derive deterministic 32-byte key via SHA-256
  return createHash("sha256").update(secret, "utf8").digest();
}

export function encryptSecret(plaintext: string, rawKey?: string): string {
  const key = deriveEncryptionKey(rawKey);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    PAYLOAD_VERSION,
    iv.toString("base64"),
    authTag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}

export function decryptSecret(payload: string, rawKey?: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== PAYLOAD_VERSION) {
    throw new TokenCryptoError("Invalid encrypted token payload format.");
  }

  const [, ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new TokenCryptoError("Incomplete encrypted token payload.");
  }

  const key = deriveEncryptionKey(rawKey);
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(dataB64, "base64");

  if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) {
    throw new TokenCryptoError("Malformed encryption IV or authentication tag.");
  }

  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv, {
      authTagLength: AUTH_TAG_LENGTH,
    });
    decipher.setAuthTag(authTag);

    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return plaintext.toString("utf8");
  } catch {
    throw new TokenCryptoError(
      "Failed to decrypt token. Credentials may be corrupted or key changed.",
    );
  }
}
