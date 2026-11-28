import crypto from "crypto";

const SECRET = process.env.PASS_HMAC_SECRET || "dev-hackathon-secret-change-me";

/**
 * PDPA Privacy-by-Design:
 * Hash LINE userId with a server-side salt so raw LINE IDs are never stored in analytics.
 */
export function hashExplorerId(lineUserId: string): string {
  return crypto
    .createHmac("sha256", SECRET)
    .update(lineUserId)
    .digest("hex")
    .slice(0, 16);
}

/**
 * Zero Location Retention:
 * Compute Haversine distance in RAM only; callers MUST NOT persist lat/lng.
 */
export function computeDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Signed Pass (Anti-Abuse):
 * Creates an HMAC-SHA256 signature for a single-use Pass.
 */
export function signPass(pulseId: string, explorerHash: string, expiresAt: string): string {
  const payload = `${pulseId}:${explorerHash}:${expiresAt}`;
  return crypto.createHmac("sha256", SECRET).update(payload).digest("hex").slice(0, 12).toUpperCase();
}

export function verifyPassSignature(
  pulseId: string,
  explorerHash: string,
  expiresAt: string,
  signature: string
): boolean {
  const expected = signPass(pulseId, explorerHash, expiresAt);
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature.toUpperCase()));
}

/**
 * Basic Anti-Scam filter for Host-submitted Pulse descriptions.
 */
const SUSPICIOUS_PATTERNS = [/โอนเงินล่วงหน้า/i, /bit\.ly/i, /tinyurl/i, /line\.me\/ti\/p/i];

export function hasSuspiciousContent(text: string): boolean {
  return SUSPICIOUS_PATTERNS.some((pattern) => pattern.test(text));
}
