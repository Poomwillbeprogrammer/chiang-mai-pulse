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
  const parsed = Date.parse(expiresAt);
  const normalizedExpiry = Number.isNaN(parsed) ? expiresAt : new Date(parsed).toISOString();
  const payload = `${pulseId}:${explorerHash}:${normalizedExpiry}`;
  return crypto.createHmac("sha256", SECRET).update(payload).digest("hex").slice(0, 12).toUpperCase();
}

export function verifyPassSignature(
  pulseId: string,
  explorerHash: string,
  expiresAt: string,
  signature: string
): boolean {
  const expectedBuf = Buffer.from(signPass(pulseId, explorerHash, expiresAt), "utf8");
  const actualBuf = Buffer.from(signature.trim().toUpperCase(), "utf8");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * LINE Webhook Signature Verification (HMAC-SHA256 base64):
 * Bypassed ONLY when non-production and LINE_CHANNEL_SECRET is unset for local dev.
 */
export function verifyLineSignature(rawBody: string, signatureHeader: string | null): boolean {
  const channelSecret = process.env.LINE_CHANNEL_SECRET;
  if (!channelSecret) {
    return process.env.NODE_ENV !== "production";
  }
  if (!signatureHeader) {
    return false;
  }

  const expectedBase64 = crypto
    .createHmac("sha256", channelSecret)
    .update(rawBody)
    .digest("base64");

  const expectedBuf = Buffer.from(expectedBase64, "utf8");
  const actualBuf = Buffer.from(signatureHeader.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Sliding-window rate limiter in RAM keyed by explorerHash.
 */
const globalForRateLimit = globalThis as typeof globalThis & {
  __cmpRateLimitMap?: Map<string, number[]>;
};

const rateLimitMap = globalForRateLimit.__cmpRateLimitMap ?? new Map<string, number[]>();
globalForRateLimit.__cmpRateLimitMap = rateLimitMap;

export function checkRateLimit(
  key: string,
  maxRequests = 5,
  windowMs = 60 * 60 * 1000
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (rateLimitMap.get(key) ?? []).filter((ts) => ts > windowStart);

  if (timestamps.length >= maxRequests) {
    rateLimitMap.set(key, timestamps);
    return {
      allowed: false,
      remaining: 0,
      resetAt: timestamps[0] + windowMs,
    };
  }

  timestamps.push(now);
  rateLimitMap.set(key, timestamps);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    resetAt: timestamps[0] + windowMs,
  };
}

/**
 * Anti-Scam filter for Host-submitted Pulse content.
 */
const SUSPICIOUS_PATTERNS = [
  /โอนเงินล่วงหน้า/i,
  /โอนก่อน/i,
  /มัดจำ/i,
  /bit\.ly/i,
  /tinyurl/i,
  /line\.me\/ti\/p/i,
  /แอดไลน์/i,
  /wa\.me/i,
  /t\.me/i,
  /พนัน/i,
  /กู้เงิน/i,
  /ดอกเบี้ย/i,
];

export function hasSuspiciousContent(text: string): boolean {
  return SUSPICIOUS_PATTERNS.some((pattern) => pattern.test(text));
}
