import { EnvironmentSnapshot, HeroSpotlightItem, Host, Pulse, SubscriptionPlan } from "@/types/domain";

export const SPOTLIGHT_DAYS_BY_PLAN: Record<SubscriptionPlan, number> = {
  free: 0,
  pro: 7,
  city_partner: 30,
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Returns whole days remaining (>= 0) until spotlight expiry. */
export function getSpotlightDaysRemaining(
  expiresAt?: string | null,
  nowMs = Date.now()
): number {
  if (!expiresAt) return 0;
  const expiryMs = Date.parse(expiresAt);
  if (!Number.isFinite(expiryMs) || expiryMs <= nowMs) return 0;
  return Math.max(1, Math.ceil((expiryMs - nowMs) / MS_PER_DAY));
}

/** Computes ISO expiry timestamp for a plan, or null for Free. */
export function computeSpotlightExpiry(
  plan: SubscriptionPlan,
  nowMs = Date.now()
): string | null {
  const days = SPOTLIGHT_DAYS_BY_PLAN[plan] ?? 0;
  if (days <= 0) return null;
  return new Date(nowMs + days * MS_PER_DAY).toISOString();
}

function pickBestPulseForHost(
  hostPulses: Pulse[],
  recommendIndoor: boolean
): Pulse | null {
  if (hostPulses.length === 0) return null;
  const sorted = [...hostPulses].sort((a, b) => {
    const aHasQuota = a.claimedPasses < a.maxPasses ? 1 : 0;
    const bHasQuota = b.claimedPasses < b.maxPasses ? 1 : 0;
    if (aHasQuota !== bHasQuota) return bHasQuota - aHasQuota;

    if (recommendIndoor && a.setting !== b.setting) {
      return a.setting === "indoor" ? -1 : 1;
    }

    return (b.googleRating ?? 4.7) - (a.googleRating ?? 4.7);
  });
  return sorted[0] ?? null;
}

/**
 * Selects verified paid-tier Host Pulses for the Hero Spotlight Carousel.
 * Enforces Verified-only gate, caps at 1 Pulse per Host (top N slides),
 * puts newly upgraded Hosts first for immediate live demo visibility,
 * and prioritizes indoor venues when PM2.5 is high without hiding outdoor venues.
 */
export function selectHeroSpotlights(
  pulses: Pulse[],
  hosts: Host[],
  env: EnvironmentSnapshot,
  maxSlides = 8,
  nowMs = Date.now()
): HeroSpotlightItem[] {
  const pulsesByHost = new Map<string, Pulse[]>();
  for (const pulse of pulses) {
    const existing = pulsesByHost.get(pulse.hostId);
    if (existing) existing.push(pulse);
    else pulsesByHost.set(pulse.hostId, [pulse]);
  }

  const items: HeroSpotlightItem[] = [];

  for (const host of hosts) {
    if (!host.verified) continue;
    if (host.plan !== "pro" && host.plan !== "city_partner") continue;

    const daysRemaining = getSpotlightDaysRemaining(host.spotlightExpiresAt, nowMs);
    if (daysRemaining <= 0 || !host.spotlightExpiresAt) continue;

    const hostPulses = pulsesByHost.get(host.id) ?? [];
    const chosenPulse = pickBestPulseForHost(hostPulses, env.recommendIndoor);
    if (!chosenPulse) continue;

    items.push({
      pulse: chosenPulse,
      hostName: host.name,
      plan: host.plan,
      spotlightDaysRemaining: daysRemaining,
      spotlightExpiresAt: host.spotlightExpiresAt,
      planUpdatedAt: host.planUpdatedAt ?? null,
      pm25Advisory: env.recommendIndoor && chosenPulse.setting === "outdoor",
    });
  }

  items.sort((a, b) => {
    const aUpdated = a.planUpdatedAt ? Date.parse(a.planUpdatedAt) : 0;
    const bUpdated = b.planUpdatedAt ? Date.parse(b.planUpdatedAt) : 0;
    if ((aUpdated > 0) !== (bUpdated > 0)) {
      return aUpdated > 0 ? -1 : 1;
    }
    if (aUpdated > 0 && bUpdated > 0 && aUpdated !== bUpdated) {
      return bUpdated - aUpdated;
    }

    if (env.recommendIndoor && a.pulse.setting !== b.pulse.setting) {
      return a.pulse.setting === "indoor" ? -1 : 1;
    }

    if (a.plan !== b.plan) {
      return a.plan === "city_partner" ? -1 : 1;
    }

    return (b.pulse.googleRating ?? 4.7) - (a.pulse.googleRating ?? 4.7);
  });

  return items.slice(0, maxSlides);
}
