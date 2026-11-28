import crypto from "crypto";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { SEED_HOSTS } from "@/data/hosts";
import { SAMPLE_PULSES } from "@/data/pulses";
import { signPass } from "@/lib/security";
import { computeSpotlightExpiry } from "@/lib/spotlight";
import { Host, Pass, Pulse, SubscriptionPlan, TelemetryEvent, TelemetryEventType } from "@/types/domain";

interface MemoryStore {
  hosts: Host[];
  pulses: Pulse[];
  passes: Pass[];
  telemetry: TelemetryEvent[];
}

const globalForStore = globalThis as typeof globalThis & {
  __cmpStore?: MemoryStore;
};

function createInitialStore(): MemoryStore {
  const now = Date.now();
  const futureExpiry = new Date(now + 4 * 60 * 60 * 1000).toISOString();
  const pastIssued = new Date(now - 25 * 60 * 1000).toISOString();
  const pastRedeemed = new Date(now - 10 * 60 * 1000).toISOString();

  const demoPass1Pulse = SAMPLE_PULSES[0];
  const demoPass2Pulse = SAMPLE_PULSES[1];
  const demoHash1 = "a1b2c3d4e5f60708";
  const demoHash2 = "9988776655443322";

  const seededPasses: Pass[] = [
    {
      id: "pass-seed-1",
      pulseId: demoPass1Pulse.id,
      explorerHash: demoHash1,
      signature: signPass(demoPass1Pulse.id, demoHash1, futureExpiry),
      issuedAt: pastIssued,
      expiresAt: futureExpiry,
      redeemedAt: pastRedeemed,
    },
    {
      id: "pass-seed-2",
      pulseId: demoPass2Pulse.id,
      explorerHash: demoHash2,
      signature: signPass(demoPass2Pulse.id, demoHash2, futureExpiry),
      issuedAt: pastIssued,
      expiresAt: futureExpiry,
    },
  ];

  const seededTelemetry: TelemetryEvent[] = [
    {
      id: "tel-seed-1",
      eventType: "discovery_ram_only",
      explorerHash: demoHash1,
      llmTokensEst: 320,
      gpsPersisted: false,
      createdAt: new Date(now - 30 * 60 * 1000).toISOString(),
    },
    {
      id: "tel-seed-2",
      eventType: "pass_claimed",
      explorerHash: demoHash1,
      pulseId: demoPass1Pulse.id,
      llmTokensEst: 0,
      gpsPersisted: false,
      createdAt: pastIssued,
    },
    {
      id: "tel-seed-3",
      eventType: "pass_redeemed",
      explorerHash: demoHash1,
      pulseId: demoPass1Pulse.id,
      llmTokensEst: 0,
      gpsPersisted: false,
      createdAt: pastRedeemed,
    },
  ];

  return {
    hosts: SEED_HOSTS.map((h) => ({
      ...h,
      spotlightExpiresAt: h.spotlightExpiresAt ?? computeSpotlightExpiry(h.plan ?? "free", now),
      planUpdatedAt: h.planUpdatedAt ?? null,
    })),
    pulses: SAMPLE_PULSES.map((p) => ({ ...p })),
    passes: seededPasses,
    telemetry: seededTelemetry,
  };
}

function getMemoryStore(): MemoryStore {
  if (!globalForStore.__cmpStore) {
    globalForStore.__cmpStore = createInitialStore();
  }
  return globalForStore.__cmpStore;
}

function getSupabaseClient(): SupabaseClient | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim();
  if (!rawUrl || !key) return null;
  try {
    const url = new URL(rawUrl).origin;
    return createClient(url, key, { auth: { persistSession: false } });
  } catch {
    return null;
  }
}

export async function listHosts(): Promise<Host[]> {
  const memHosts = getMemoryStore().hosts;
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb.from("hosts").select("*").order("name");
      if (!error && data && data.length > 0) {
        const sbHosts: Host[] = data.map((r) => {
          const memMatch = memHosts.find((h) => h.id === r.id);
          const resolvedPlan = (r.plan as SubscriptionPlan | undefined) ?? memMatch?.plan ?? "free";
          return {
            id: r.id,
            name: r.name,
            verified: typeof r.verified === "boolean" ? r.verified : Boolean(memMatch?.verified),
            district: r.district,
            contactLineId: r.contact_line_id ?? memMatch?.contactLineId,
            plan: resolvedPlan,
            verificationRequested:
              typeof r.verification_requested === "boolean"
                ? r.verification_requested
                : Boolean(memMatch?.verificationRequested),
            spotlightExpiresAt:
              resolvedPlan === "free"
                ? null
                : r.spotlight_expires_at !== undefined
                  ? r.spotlight_expires_at
                  : (memMatch?.spotlightExpiresAt ?? computeSpotlightExpiry(resolvedPlan)),
            planUpdatedAt:
              resolvedPlan === "free"
                ? null
                : r.plan_updated_at !== undefined
                  ? r.plan_updated_at
                  : (memMatch?.planUpdatedAt ?? null),
          };
        });
        const sbById = new Map(sbHosts.map((h) => [h.id, h]));
        const memIds = new Set(memHosts.map((h) => h.id));
        return [
          ...memHosts.map((h) => sbById.get(h.id) ?? h),
          ...sbHosts.filter((s) => !memIds.has(s.id)),
        ];
      }
    } catch {
      // Fallback to in-memory store
    }
  }
  return memHosts;
}

export async function getHostById(id: string): Promise<Host | null> {
  const hosts = await listHosts();
  return hosts.find((h) => h.id === id) ?? null;
}

export async function updateHostVerification(
  hostId: string,
  verified: boolean
): Promise<Host | null> {
  const store = getMemoryStore();
  const memHost = store.hosts.find((h) => h.id === hostId);
  if (memHost) {
    memHost.verified = verified;
    if (verified) {
      memHost.verificationRequested = false;
    }
  }

  const sb = getSupabaseClient();
  if (sb) {
    try {
      await sb
        .from("hosts")
        .update({ verified })
        .eq("id", hostId);
    } catch {
      // Ignore Supabase errors; in-memory state already updated
    }
  }

  return getHostById(hostId);
}

export async function requestHostVerification(hostId: string): Promise<Host | null> {
  const store = getMemoryStore();
  const memHost = store.hosts.find((h) => h.id === hostId);
  if (memHost) {
    memHost.verificationRequested = true;
  }

  const sb = getSupabaseClient();
  if (sb) {
    try {
      await sb
        .from("hosts")
        .update({ verification_requested: true })
        .eq("id", hostId);
    } catch {
      // Column may not exist in older Supabase schema; keep in-memory flag
    }
  }

  return getHostById(hostId);
}

export async function updateHostPlan(
  hostId: string,
  plan: SubscriptionPlan
): Promise<Host | null> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const spotlightExpiresAt = computeSpotlightExpiry(plan, nowMs);
  const planUpdatedAt = plan === "free" ? null : nowIso;

  const store = getMemoryStore();
  const memHost = store.hosts.find((h) => h.id === hostId);
  if (memHost) {
    memHost.plan = plan;
    memHost.spotlightExpiresAt = spotlightExpiresAt;
    memHost.planUpdatedAt = planUpdatedAt;
  }

  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { error } = await sb
        .from("hosts")
        .update({
          plan,
          spotlight_expires_at: spotlightExpiresAt,
          plan_updated_at: planUpdatedAt,
        })
        .eq("id", hostId);
      if (error) {
        await sb
          .from("hosts")
          .update({ plan })
          .eq("id", hostId);
      }
    } catch {
      // Column may not exist in older Supabase schema; keep in-memory plan
    }
  }

  return getHostById(hostId);
}

export async function listPulses(): Promise<Pulse[]> {
  const memPulses = getMemoryStore().pulses;
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb.from("pulses").select("*").order("created_at", { ascending: false });
      if (!error && data && data.length > 0) {
        const memById = new Map(memPulses.map((p) => [p.id, p]));
        const sbPulses: Pulse[] = data.map((r) => {
          const memMatch = memById.get(r.id);
          return {
            id: r.id,
            hostId: r.host_id,
            title: r.title,
            description: r.description,
            category: r.category,
            setting: r.setting,
            lat: Number(r.lat),
            lng: Number(r.lng),
            district: r.district,
            startsAt: r.starts_at,
            endsAt: r.ends_at,
            passPerk: r.pass_perk,
            maxPasses: Number(r.max_passes),
            claimedPasses: Number(r.claimed_passes),
            imageUrl: r.image_url ?? memMatch?.imageUrl ?? `/images/cat-${r.category}.jpg`,
            googleMapsUrl:
              r.google_maps_url ??
              memMatch?.googleMapsUrl ??
              `https://www.google.com/maps/search/?api=1&query=${Number(r.lat)},${Number(r.lng)}`,
            googleRating:
              typeof r.google_rating === "number" ? r.google_rating : (memMatch?.googleRating ?? 4.8),
            googleReviewCount:
              typeof r.google_review_count === "number"
                ? r.google_review_count
                : memMatch?.googleReviewCount,
            googleReviews: memMatch?.googleReviews,
          };
        });
        const sbIds = new Set(sbPulses.map((p) => p.id));
        return [...sbPulses, ...memPulses.filter((p) => !sbIds.has(p.id))];
      }
    } catch {
      // Fallback to in-memory store
    }
  }
  return memPulses;
}

export async function getPulseById(id: string): Promise<Pulse | null> {
  const pulses = await listPulses();
  return pulses.find((p) => p.id === id) ?? null;
}

export type CreatePulseInput = Omit<Pulse, "id" | "claimedPasses">;

export async function createPulse(input: CreatePulseInput): Promise<Pulse> {
  const pulse: Pulse = {
    ...input,
    id: `pulse-${crypto.randomUUID().slice(0, 8)}`,
    claimedPasses: 0,
  };

  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { error } = await sb.from("pulses").insert({
        id: pulse.id,
        host_id: pulse.hostId,
        title: pulse.title,
        description: pulse.description,
        category: pulse.category,
        setting: pulse.setting,
        lat: pulse.lat,
        lng: pulse.lng,
        district: pulse.district,
        starts_at: pulse.startsAt,
        ends_at: pulse.endsAt,
        pass_perk: pulse.passPerk,
        max_passes: pulse.maxPasses,
        claimed_passes: 0,
      });
      if (!error) return pulse;
    } catch {
      // Fallback to in-memory store
    }
  }

  getMemoryStore().pulses.unshift(pulse);
  return pulse;
}

export async function findActiveOrRedeemedPass(
  pulseId: string,
  explorerHash: string
): Promise<{ status: "redeemed"; pass: Pass } | { status: "active"; pass: Pass } | null> {
  const passes = await listPasses();
  const matching = passes.filter(
    (p) => p.pulseId === pulseId && p.explorerHash === explorerHash
  );
  if (matching.length === 0) return null;

  const redeemed = matching.find((p) => Boolean(p.redeemedAt));
  if (redeemed) {
    return { status: "redeemed", pass: redeemed };
  }

  const nowMs = Date.now();
  const active = matching.find((p) => {
    const expMs = Date.parse(p.expiresAt);
    return Number.isFinite(expMs) && expMs > nowMs;
  });
  if (active) {
    return { status: "active", pass: active };
  }

  return null;
}

export async function issuePass(
  pulseId: string,
  explorerHash: string,
  ttlHours = 4
): Promise<
  { pass: Pass; pulse: Pulse; alreadyClaimed?: boolean } | { error: string; status: number }
> {
  const store = getMemoryStore();
  const pulse = await getPulseById(pulseId);
  if (!pulse) {
    return { error: "ไม่พบ Pulse ที่เลือก", status: 404 };
  }

  const existing = await findActiveOrRedeemedPass(pulseId, explorerHash);
  if (existing?.status === "redeemed") {
    return {
      error: "บัญชีนี้ใช้สิทธิ์ Pass ของพิกัดลับนี้ไปแล้ว (จำกัด 1 สิทธิ์ต่อบัญชี)",
      status: 409,
    };
  }
  if (existing?.status === "active") {
    return {
      pass: existing.pass,
      pulse,
      alreadyClaimed: true,
    };
  }

  if (pulse.claimedPasses >= pulse.maxPasses) {
    return { error: "สิทธิ์ Pass ของกิจกรรมนี้ถูกจองครบแล้ว", status: 409 };
  }

  const issuedAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();
  const signature = signPass(pulseId, explorerHash, expiresAt);

  const pass: Pass = {
    id: `pass-${crypto.randomUUID().slice(0, 8)}`,
    pulseId,
    explorerHash,
    signature,
    issuedAt,
    expiresAt,
  };

  const sb = getSupabaseClient();
  let persistedInDb = false;
  if (sb) {
    try {
      const { error: passErr } = await sb.from("passes").insert({
        id: pass.id,
        pulse_id: pass.pulseId,
        explorer_hash: pass.explorerHash,
        signature: pass.signature,
        issued_at: pass.issuedAt,
        expires_at: pass.expiresAt,
      });
      if (!passErr) {
        await sb
          .from("pulses")
          .update({ claimed_passes: pulse.claimedPasses + 1 })
          .eq("id", pulseId);
        persistedInDb = true;
      }
    } catch {
      persistedInDb = false;
    }
  }

  const memPulse = store.pulses.find((p) => p.id === pulseId);
  if (memPulse) {
    memPulse.claimedPasses += 1;
  }
  if (!persistedInDb) {
    store.passes.unshift(pass);
  }

  await logTelemetry({
    eventType: "pass_claimed",
    explorerHash,
    pulseId,
    llmTokensEst: 0,
  });

  return {
    pass,
    pulse: { ...pulse, claimedPasses: pulse.claimedPasses + 1 },
  };
}

export async function listPasses(): Promise<Pass[]> {
  const memPasses = getMemoryStore().passes;
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb.from("passes").select("*");
      if (!error && data) {
        const sbPasses: Pass[] = data.map((r) => ({
          id: r.id,
          pulseId: r.pulse_id,
          explorerHash: r.explorer_hash,
          signature: r.signature,
          issuedAt: r.issued_at,
          expiresAt: r.expires_at,
          redeemedAt: r.redeemed_at ?? undefined,
        }));
        const sbIds = new Set(sbPasses.map((p) => p.id));
        return [...sbPasses, ...memPasses.filter((p) => !sbIds.has(p.id))];
      }
    } catch {
      // Fallback to memory store
    }
  }

  return memPasses;
}

export async function getPassBySignature(signature: string): Promise<Pass | null> {
  const normalized = signature.trim().toUpperCase();
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from("passes")
        .select("*")
        .eq("signature", normalized)
        .maybeSingle();
      if (!error && data) {
        return {
          id: data.id,
          pulseId: data.pulse_id,
          explorerHash: data.explorer_hash,
          signature: data.signature,
          issuedAt: data.issued_at,
          expiresAt: data.expires_at,
          redeemedAt: data.redeemed_at ?? undefined,
        };
      }
    } catch {
      // Fallback to in-memory store
    }
  }

  return getMemoryStore().passes.find((p) => p.signature.toUpperCase() === normalized) ?? null;
}

export async function redeemPass(signature: string): Promise<Pass | null> {
  const normalized = signature.trim().toUpperCase();
  const redeemedAt = new Date().toISOString();

  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from("passes")
        .update({ redeemed_at: redeemedAt })
        .eq("signature", normalized)
        .is("redeemed_at", null)
        .select("*")
        .maybeSingle();
      if (!error && data) {
        const redeemed: Pass = {
          id: data.id,
          pulseId: data.pulse_id,
          explorerHash: data.explorer_hash,
          signature: data.signature,
          issuedAt: data.issued_at,
          expiresAt: data.expires_at,
          redeemedAt: data.redeemed_at ?? redeemedAt,
        };
        await logTelemetry({
          eventType: "pass_redeemed",
          explorerHash: redeemed.explorerHash,
          pulseId: redeemed.pulseId,
          llmTokensEst: 0,
        });
        return redeemed;
      }
    } catch {
      // Fallback to in-memory store
    }
  }

  const pass = getMemoryStore().passes.find((p) => p.signature.toUpperCase() === normalized);
  if (!pass || pass.redeemedAt) return null;
  pass.redeemedAt = redeemedAt;

  await logTelemetry({
    eventType: "pass_redeemed",
    explorerHash: pass.explorerHash,
    pulseId: pass.pulseId,
    llmTokensEst: 0,
  });

  return pass;
}

export async function logTelemetry(input: {
  eventType: TelemetryEventType;
  explorerHash?: string;
  pulseId?: string;
  llmTokensEst?: number;
}): Promise<TelemetryEvent> {
  // PDPA invariant: GPS coordinates are NEVER persisted
  const event: TelemetryEvent = {
    id: `tel-${crypto.randomUUID().slice(0, 8)}`,
    eventType: input.eventType,
    explorerHash: input.explorerHash,
    pulseId: input.pulseId,
    llmTokensEst: input.llmTokensEst ?? 0,
    gpsPersisted: false,
    createdAt: new Date().toISOString(),
  };

  const sb = getSupabaseClient();
  if (sb) {
    try {
      await sb.from("telemetry_events").insert({
        event_type: event.eventType,
        explorer_hash: event.explorerHash ?? null,
        pulse_id: event.pulseId ?? null,
        llm_tokens_est: event.llmTokensEst,
        gps_persisted: false,
      });
    } catch {
      // Ignore DB telemetry error and still record in memory
    }
  }

  getMemoryStore().telemetry.unshift(event);
  if (getMemoryStore().telemetry.length > 200) {
    getMemoryStore().telemetry.length = 200;
  }
  return event;
}

export async function listTelemetry(limit = 15): Promise<TelemetryEvent[]> {
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from("telemetry_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (!error && data && data.length > 0) {
        return data.map((r) => ({
          id: String(r.id),
          eventType: r.event_type,
          explorerHash: r.explorer_hash ?? undefined,
          pulseId: r.pulse_id ?? undefined,
          llmTokensEst: Number(r.llm_tokens_est ?? 0),
          gpsPersisted: false,
          createdAt: r.created_at,
        }));
      }
    } catch {
      // Fallback
    }
  }
  return getMemoryStore().telemetry.slice(0, limit);
}

export async function getStoreStats(): Promise<{
  passesIssuedCount: number;
  passesRedeemedCount: number;
  scamsBlockedCount: number;
  ramOnlyLookupsCount: number;
  totalLlmTokens: number;
}> {
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const [{ data: passRows, error: passErr }, { data: telRows, error: telErr }] =
        await Promise.all([
          sb.from("passes").select("redeemed_at"),
          sb.from("telemetry_events").select("event_type, llm_tokens_est"),
        ]);
      if (!passErr && !telErr && passRows && telRows) {
        return {
          passesIssuedCount: passRows.length,
          passesRedeemedCount: passRows.filter((p) => Boolean(p.redeemed_at)).length,
          scamsBlockedCount: telRows.filter((t) => t.event_type === "scam_blocked").length,
          ramOnlyLookupsCount: telRows.filter((t) => t.event_type === "discovery_ram_only").length,
          totalLlmTokens: telRows.reduce((sum, t) => sum + Number(t.llm_tokens_est ?? 0), 0),
        };
      }
    } catch {
      // Fallback to memory stats
    }
  }

  const store = getMemoryStore();
  const passes = store.passes;
  const telemetry = store.telemetry;

  return {
    passesIssuedCount: Math.max(
      passes.length,
      store.pulses.reduce((sum, p) => sum + p.claimedPasses, 0)
    ),
    passesRedeemedCount: passes.filter((p) => Boolean(p.redeemedAt)).length,
    scamsBlockedCount: telemetry.filter((t) => t.eventType === "scam_blocked").length,
    ramOnlyLookupsCount: telemetry.filter((t) => t.eventType === "discovery_ram_only").length,
    totalLlmTokens: telemetry.reduce((sum, t) => sum + t.llmTokensEst, 0),
  };
}
