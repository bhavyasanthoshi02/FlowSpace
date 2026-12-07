import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { deriveEncryptionKey } from "./crypto";

export const OAUTH_STATE_COOKIE_NAME = "flowspace_gdrive_oauth_state";
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export interface OAuthStateBundle {
  state: string;
  cookieValue: string;
  maxAgeSeconds: number;
}

function signStatePayload(payload: string, rawKey?: string): string {
  const key = deriveEncryptionKey(rawKey);
  return createHmac("sha256", key).update(payload, "utf8").digest("base64url");
}

export function createOAuthState(
  userId: string,
  rawKey?: string,
  nowMs: number = Date.now(),
): OAuthStateBundle {
  const nonce = randomBytes(24).toString("base64url");
  const expiresAt = nowMs + STATE_TTL_MS;
  const payload = `${nonce}.${userId}.${expiresAt}`;
  const signature = signStatePayload(payload, rawKey);
  const signedToken = `${payload}.${signature}`;

  return {
    state: nonce,
    cookieValue: signedToken,
    maxAgeSeconds: Math.floor(STATE_TTL_MS / 1000),
  };
}

export function verifyOAuthState(
  receivedState: string | null | undefined,
  cookieValue: string | null | undefined,
  authenticatedUserId: string,
  rawKey?: string,
  nowMs: number = Date.now(),
): boolean {
  if (!receivedState || !cookieValue || !authenticatedUserId) {
    return false;
  }

  const parts = cookieValue.split(".");
  if (parts.length !== 4) {
    return false;
  }

  const [nonce, userId, expiresAtRaw, providedSig] = parts;
  if (!nonce || !userId || !expiresAtRaw || !providedSig) {
    return false;
  }

  if (userId !== authenticatedUserId) {
    return false;
  }

  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt) || nowMs > expiresAt) {
    return false;
  }

  // Constant-time nonce check
  const aNonce = Buffer.from(receivedState, "utf8");
  const bNonce = Buffer.from(nonce, "utf8");
  if (aNonce.length !== bNonce.length || !timingSafeEqual(aNonce, bNonce)) {
    return false;
  }

  // Constant-time HMAC signature check
  const expectedSig = signStatePayload(
    `${nonce}.${userId}.${expiresAtRaw}`,
    rawKey,
  );
  const aSig = Buffer.from(providedSig, "utf8");
  const bSig = Buffer.from(expectedSig, "utf8");
  if (aSig.length !== bSig.length || !timingSafeEqual(aSig, bSig)) {
    return false;
  }

  return true;
}
