import { createHmac } from "crypto";

/**
 * The Google OAuth callback is a plain browser redirect — no X-Telegram-Init-Data
 * header to authenticate it. `state` carries the businessId across that redirect,
 * signed so an attacker can't point their own Google consent at someone else's
 * business by crafting an arbitrary state value.
 */
const STATE_TTL_MS = 10 * 60 * 1000;

export function encodeOAuthState(businessId: string, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ businessId, expiresAt: Date.now() + STATE_TTL_MS })).toString(
    "base64url",
  );
  const signature = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${signature}`;
}

export function decodeOAuthState(state: string, secret: string): string {
  const [payload, signature] = state.split(".");
  if (!payload || !signature) {
    throw new Error("Malformed OAuth state");
  }

  const expectedSignature = createHmac("sha256", secret).update(payload).digest("hex");
  if (signature !== expectedSignature) {
    throw new Error("Invalid OAuth state signature");
  }

  const parsed = JSON.parse(Buffer.from(payload, "base64url").toString());
  if (typeof parsed.businessId !== "string" || typeof parsed.expiresAt !== "number") {
    throw new Error("Malformed OAuth state payload");
  }
  if (Date.now() > parsed.expiresAt) {
    throw new Error("OAuth state expired");
  }

  return parsed.businessId;
}
