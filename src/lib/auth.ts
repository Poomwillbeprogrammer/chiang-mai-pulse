import { SessionUser, SubscriptionPlan } from "@/types/domain";

export const SESSION_COOKIE_NAME = "painaidee_session";

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface PlanLimitConfig {
  id: SubscriptionPlan;
  label: string;
  priceThb: number;
  maxActivePulses: number | null; // null = unlimited
  maxPassesPerPulse: number;
  summaryTh: string;
}

export const PLAN_LIMITS: Record<SubscriptionPlan, PlanLimitConfig> = {
  free: {
    id: "free",
    label: "Free",
    priceThb: 0,
    maxActivePulses: 1,
    maxPassesPerPulse: 20,
    summaryTh: "สูงสุด 1 Active Pulse · ไม่เกิน 20 Pass/Pulse",
  },
  pro: {
    id: "pro",
    label: "Pro",
    priceThb: 299,
    maxActivePulses: 5,
    maxPassesPerPulse: 100,
    summaryTh: "สูงสุด 5 Active Pulses · ไม่เกิน 100 Pass/Pulse",
  },
  city_partner: {
    id: "city_partner",
    label: "City Partner",
    priceThb: 990,
    maxActivePulses: null,
    maxPassesPerPulse: 500,
    summaryTh: "ไม่จำกัดจำนวน Pulses · สูงสุด 500 Pass/Pulse",
  },
};

export interface DemoAccountRecord {
  username: string;
  password: string;
  user: SessionUser;
}

export const DEMO_ACCOUNTS: DemoAccountRecord[] = [
  {
    username: "admin",
    password: "admin2026",
    user: {
      role: "admin",
      username: "admin",
      displayName: "Chiang Mai City Admin",
    },
  },
  {
    username: "nimman",
    password: "host2026",
    user: {
      role: "host",
      username: "nimman",
      displayName: "Nimman Soi 9 Slow Bar",
      hostId: "host-nimman-roast",
    },
  },
  {
    username: "demo",
    password: "demo2026",
    user: {
      role: "host",
      username: "demo",
      displayName: "Unverified Pop-up Account",
      hostId: "host-unverified-demo",
    },
  },
  {
    username: "explorer1",
    password: "pass2026",
    user: {
      role: "explorer",
      username: "explorer1",
      displayName: "Ploy (นิมมาน)",
    },
  },
  {
    username: "explorer2",
    password: "pass2026",
    user: {
      role: "explorer",
      username: "explorer2",
      displayName: "Ton (คูเมือง)",
    },
  },
  {
    username: "explorer3",
    password: "pass2026",
    user: {
      role: "explorer",
      username: "explorer3",
      displayName: "Mint (ช้างม่อย)",
    },
  },
];

const globalForExplorerAuth = globalThis as typeof globalThis & {
  __cmpExplorerUsers?: Map<string, DemoAccountRecord>;
};

const registeredExplorers =
  globalForExplorerAuth.__cmpExplorerUsers ?? new Map<string, DemoAccountRecord>();
globalForExplorerAuth.__cmpExplorerUsers = registeredExplorers;

export function registerExplorerAccount(
  username: string,
  password: string,
  displayName?: string
): { user: SessionUser } | { error: string; status: number } {
  const normalizedUser = username.trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,24}$/.test(normalizedUser)) {
    return {
      error: "ชื่อผู้ใช้ต้องเป็นภาษาอังกฤษหรือตัวเลข 3–24 ตัวอักษร (a-z, 0-9, _ . -)",
      status: 400,
    };
  }
  if (password.length < 4) {
    return { error: "รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร", status: 400 };
  }
  if (
    DEMO_ACCOUNTS.some((acc) => acc.username === normalizedUser) ||
    registeredExplorers.has(normalizedUser)
  ) {
    return { error: "ชื่อผู้ใช้นี้ถูกใช้งานแล้ว", status: 409 };
  }

  const user: SessionUser = {
    role: "explorer",
    username: normalizedUser,
    displayName: displayName?.trim() || normalizedUser,
  };
  registeredExplorers.set(normalizedUser, {
    username: normalizedUser,
    password,
    user,
  });
  return { user };
}

export function authenticateCredentials(username: string, password: string): SessionUser | null {
  const normalizedUser = username.trim().toLowerCase();
  const match =
    DEMO_ACCOUNTS.find((acc) => acc.username === normalizedUser && acc.password === password) ??
    registeredExplorers.get(normalizedUser);
  if (!match || match.password !== password) return null;
  return { ...match.user };
}

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.PASS_HMAC_SECRET ||
    "dev-hackathon-secret-change-me"
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(getAuthSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

interface SessionPayload extends SessionUser {
  exp: number;
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  const encoder = new TextEncoder();
  const payload: SessionPayload = {
    role: user.role,
    username: user.username,
    displayName: user.displayName,
    ...(user.hostId ? { hostId: user.hostId } : {}),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey();
  const sigBuf = await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64));
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(token: string | null | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const sigBytes = base64UrlToBytes(sigB64);
  if (!sigBytes) return null;

  try {
    const encoder = new TextEncoder();
    const key = await importHmacKey();
    const valid = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes as BufferSource,
      encoder.encode(payloadB64)
    );
    if (!valid) return null;

    const payloadBytes = base64UrlToBytes(payloadB64);
    if (!payloadBytes) return null;
    const decoded = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<SessionPayload>;

    if (
      (decoded.role !== "explorer" && decoded.role !== "host" && decoded.role !== "admin") ||
      typeof decoded.username !== "string" ||
      typeof decoded.displayName !== "string" ||
      typeof decoded.exp !== "number" ||
      decoded.exp <= Date.now()
    ) {
      return null;
    }

    return {
      role: decoded.role,
      username: decoded.username,
      displayName: decoded.displayName,
      ...(typeof decoded.hostId === "string" ? { hostId: decoded.hostId } : {}),
    };
  } catch {
    return null;
  }
}

export function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const segments = cookieHeader.split(";");
  for (const segment of segments) {
    const idx = segment.indexOf("=");
    if (idx === -1) continue;
    const key = segment.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(segment.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function getSessionFromRequest(req: Request): Promise<SessionUser | null> {
  const token = extractCookieValue(req.headers.get("cookie"), SESSION_COOKIE_NAME);
  return verifySessionToken(token);
}

export function getSessionCookieOptions(maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000)) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: maxAgeSeconds,
  };
}
