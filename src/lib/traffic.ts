import { computeDistanceKm } from "@/lib/security";
import { CrowdLevel, DistrictTraffic, Pulse, TrafficSnapshot } from "@/types/domain";

const CACHE_TTL_MS = 20 * 60 * 1000;
const TOMTOM_TIMEOUT_MS = 2500;
const BASELINE_SOURCE = "Baseline Peak-Hour Model (Chiang Mai)";
const TOMTOM_FLOW_SOURCE = "TomTom Traffic Flow";

let cachedSnapshot: TrafficSnapshot | null = null;
let cacheExpiresAt = 0;

interface DistrictProfile {
  district: string;
  lat: number;
  lng: number;
  freeFlowSpeed: number;
  baseCongestion: number;
  rushMultiplier: number;
}

const CHIANG_MAI_DISTRICTS: readonly DistrictProfile[] = [
  { district: "นิมมาน", lat: 18.7975, lng: 98.9678, freeFlowSpeed: 38, baseCongestion: 0.32, rushMultiplier: 1.45 },
  { district: "คูเมือง", lat: 18.7883, lng: 98.9853, freeFlowSpeed: 40, baseCongestion: 0.30, rushMultiplier: 1.40 },
  { district: "สันติธรรม", lat: 18.8012, lng: 98.9756, freeFlowSpeed: 42, baseCongestion: 0.24, rushMultiplier: 1.25 },
  { district: "ช้างม่อย", lat: 18.7905, lng: 98.9961, freeFlowSpeed: 38, baseCongestion: 0.30, rushMultiplier: 1.40 },
  { district: "วัดเกต", lat: 18.7897, lng: 99.0044, freeFlowSpeed: 44, baseCongestion: 0.22, rushMultiplier: 1.20 },
  { district: "สุเทพ", lat: 18.7764, lng: 98.9482, freeFlowSpeed: 48, baseCongestion: 0.16, rushMultiplier: 1.10 },
  { district: "แม่ริม", lat: 18.9125, lng: 98.9438, freeFlowSpeed: 58, baseCongestion: 0.12, rushMultiplier: 1.05 },
];

interface BangkokClock {
  hourDecimal: number;
  isWeekend: boolean;
}

function getBangkokClock(now = new Date()): BangkokClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const hour = Number.isFinite(rawHour) ? rawHour % 24 : 12;

  return {
    hourDecimal: hour + (Number.isFinite(minute) ? minute : 0) / 60,
    isWeekend: weekday === "Fri" || weekday === "Sat" || weekday === "Sun",
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function classifyCrowdLevel(score: number): CrowdLevel {
  if (score < 35) return "low";
  if (score <= 70) return "moderate";
  return "high";
}

export const CROWD_LABELS: Record<CrowdLevel, string> = {
  low: "โล่ง",
  moderate: "คึกคัก",
  high: "หนาแน่น",
};

function computeTimeOfDayLoad(clock: BangkokClock): number {
  const { hourDecimal, isWeekend } = clock;
  let load = 0.35;

  if (hourDecimal >= 7.5 && hourDecimal < 9.5) {
    load = 0.85; // Morning commute
  } else if (hourDecimal >= 9.5 && hourDecimal < 12.0) {
    load = 0.55;
  } else if (hourDecimal >= 12.0 && hourDecimal < 16.5) {
    load = 0.72; // Lunch & afternoon cafe flow
  } else if (hourDecimal >= 16.5 && hourDecimal <= 20.5) {
    load = 1.15; // Afternoon/evening rush (16:30-20:30)
  } else if (hourDecimal > 20.5 && hourDecimal <= 22.5) {
    load = 0.65;
  } else {
    load = 0.25; // Late night / early morning
  }

  if (isWeekend && hourDecimal >= 11.0 && hourDecimal <= 22.0) {
    load += 0.15;
  }
  return load;
}

function buildBaselineDistrict(
  profile: DistrictProfile,
  clock: BangkokClock,
  fetchedAt: string
): DistrictTraffic {
  const timeLoad = computeTimeOfDayLoad(clock);
  const congestionRatio = clamp(
    Math.round(profile.baseCongestion * profile.rushMultiplier * timeLoad * 1000) / 1000,
    0.05,
    0.85
  );
  const currentSpeed = Math.max(8, Math.round(profile.freeFlowSpeed * (1 - congestionRatio)));
  const normalizedRatio = clamp(1 - currentSpeed / Math.max(1, profile.freeFlowSpeed), 0, 1);
  const crowdScore = Math.round(normalizedRatio * 100);

  return {
    district: profile.district,
    lat: profile.lat,
    lng: profile.lng,
    currentSpeed,
    freeFlowSpeed: profile.freeFlowSpeed,
    congestionRatio: Math.round(normalizedRatio * 1000) / 1000,
    crowdScore,
    crowdLevel: classifyCrowdLevel(crowdScore),
    source: BASELINE_SOURCE,
    fetchedAt,
  };
}

async function fetchTomTomDistrict(
  profile: DistrictProfile,
  apiKey: string,
  fetchedAt: string
): Promise<DistrictTraffic | null> {
  try {
    const url = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=${profile.lat},${profile.lng}&key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TOMTOM_TIMEOUT_MS) });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      flowSegmentData?: { currentSpeed?: number; freeFlowSpeed?: number };
    };
    const currentSpeed = Number(data.flowSegmentData?.currentSpeed);
    const freeFlowSpeed = Number(data.flowSegmentData?.freeFlowSpeed);
    if (!Number.isFinite(currentSpeed) || !Number.isFinite(freeFlowSpeed) || freeFlowSpeed <= 0) {
      return null;
    }

    const congestionRatio = clamp(1 - currentSpeed / Math.max(1, freeFlowSpeed), 0, 1);
    const crowdScore = Math.round(congestionRatio * 100);

    return {
      district: profile.district,
      lat: profile.lat,
      lng: profile.lng,
      currentSpeed: Math.round(currentSpeed),
      freeFlowSpeed: Math.round(freeFlowSpeed),
      congestionRatio: Math.round(congestionRatio * 1000) / 1000,
      crowdScore,
      crowdLevel: classifyCrowdLevel(crowdScore),
      source: TOMTOM_FLOW_SOURCE,
      fetchedAt,
    };
  } catch {
    return null;
  }
}

function buildSnapshot(districts: DistrictTraffic[], source: string, fetchedAt: string): TrafficSnapshot {
  const averageCongestionPct =
    districts.length > 0
      ? Math.round(
          (districts.reduce((sum, d) => sum + d.congestionRatio, 0) / districts.length) * 100
        )
      : 0;

  return {
    city: "Chiang Mai",
    districts,
    averageCongestionPct,
    source,
    fetchedAt,
  };
}

/**
 * Returns traffic density across 7 Chiang Mai districts with a 20-minute in-memory cache.
 * Uses TomTom Traffic Flow API when TOMTOM_API_KEY is configured, and falls back to a
 * deterministic Chiang Mai peak-hour baseline model at 0 THB.
 */
export async function getChiangMaiTraffic(): Promise<TrafficSnapshot> {
  const now = Date.now();
  if (cachedSnapshot && now < cacheExpiresAt) {
    return cachedSnapshot;
  }

  const fetchedAt = new Date(now).toISOString();
  const clock = getBangkokClock(new Date(now));
  const apiKey = process.env.TOMTOM_API_KEY?.trim();

  if (!apiKey) {
    const districts = CHIANG_MAI_DISTRICTS.map((p) => buildBaselineDistrict(p, clock, fetchedAt));
    cachedSnapshot = buildSnapshot(districts, BASELINE_SOURCE, fetchedAt);
    cacheExpiresAt = now + CACHE_TTL_MS;
    return cachedSnapshot;
  }

  const results = await Promise.allSettled(
    CHIANG_MAI_DISTRICTS.map((p) => fetchTomTomDistrict(p, apiKey, fetchedAt))
  );

  let tomtomSuccessCount = 0;
  const districts: DistrictTraffic[] = CHIANG_MAI_DISTRICTS.map((profile, idx) => {
    const res = results[idx];
    if (res.status === "fulfilled" && res.value) {
      tomtomSuccessCount += 1;
      return res.value;
    }
    return buildBaselineDistrict(profile, clock, fetchedAt);
  });

  if (tomtomSuccessCount === 0) {
    // Do not cache transient TomTom outage for the full 20-minute TTL
    return buildSnapshot(districts, BASELINE_SOURCE, fetchedAt);
  }

  const source =
    tomtomSuccessCount === CHIANG_MAI_DISTRICTS.length
      ? `${TOMTOM_FLOW_SOURCE} (7 Chiang Mai Districts)`
      : `${TOMTOM_FLOW_SOURCE} + ${BASELINE_SOURCE}`;

  cachedSnapshot = buildSnapshot(districts, source, fetchedAt);
  cacheExpiresAt = now + CACHE_TTL_MS;
  return cachedSnapshot;
}

function findMatchingDistrict(
  traffic: TrafficSnapshot,
  districtName: string | undefined,
  lat: number,
  lng: number
): DistrictTraffic | null {
  if (traffic.districts.length === 0) return null;

  if (districtName) {
    const exact = traffic.districts.find((d) => d.district === districtName.trim());
    if (exact) return exact;
  }

  let nearest = traffic.districts[0];
  let minDist = computeDistanceKm(lat, lng, nearest.lat, nearest.lng);
  for (let i = 1; i < traffic.districts.length; i += 1) {
    const candidate = traffic.districts[i];
    const dist = computeDistanceKm(lat, lng, candidate.lat, candidate.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = candidate;
    }
  }
  return nearest;
}

function computePopularityAndPeakSignal(pulse: Pulse, clock: BangkokClock): number {
  const reviewCount = Math.max(0, pulse.googleReviewCount ?? 0);
  // Log-normalized Google review count up to 65 points
  const reviewScore = Math.min(65, (Math.log10(reviewCount + 1) / Math.log10(2001)) * 65);

  const { hourDecimal, isWeekend } = clock;
  let peakBoost = 5;

  if (pulse.category === "market" && hourDecimal >= 17 && hourDecimal <= 22) {
    peakBoost = 25;
  } else if (pulse.category === "cafe" && hourDecimal >= 13 && hourDecimal <= 17) {
    peakBoost = 22;
  } else if (hourDecimal >= 17 && hourDecimal <= 21.5) {
    peakBoost = 18;
  } else if (hourDecimal >= 13 && hourDecimal < 17) {
    peakBoost = 14;
  } else if (hourDecimal >= 22 || hourDecimal < 7) {
    peakBoost = 0;
  }

  if (isWeekend && hourDecimal >= 10 && hourDecimal <= 22) {
    peakBoost += 10;
  }

  return clamp(reviewScore + peakBoost, 0, 100);
}

/**
 * Computes the 3-signal Hybrid Crowd Score (0..100) combining Traffic Flow (50%),
 * Popularity + Thailand Peak Hour (30%), and App Pass Activity (20%).
 */
export function computeHybridCrowdScore(
  pulse: Pulse,
  traffic: TrafficSnapshot,
  recentRedeemedCount = 0
): { score: number; level: CrowdLevel; labelTh: string } {
  const matchedDistrict = findMatchingDistrict(traffic, pulse.district, pulse.lat, pulse.lng);
  const trafficSignal = matchedDistrict
    ? matchedDistrict.congestionRatio * 100
    : clamp(traffic.averageCongestionPct, 0, 100);

  const clock = getBangkokClock();
  const popularityPeakSignal = computePopularityAndPeakSignal(pulse, clock);

  const passRatioPct = (pulse.claimedPasses / Math.max(1, pulse.maxPasses)) * 100;
  const redeemedBoost = Math.min(25, Math.max(0, recentRedeemedCount) * 5);
  const passActivitySignal = clamp(passRatioPct + redeemedBoost, 0, 100);

  const rawScore = trafficSignal * 0.5 + popularityPeakSignal * 0.3 + passActivitySignal * 0.2;
  const score = Math.round(clamp(rawScore, 0, 100));
  const level = classifyCrowdLevel(score);

  return {
    score,
    level,
    labelTh: CROWD_LABELS[level],
  };
}

/**
 * Estimates real-time travel minutes between two coordinates entirely in RAM (PDPA Zero-GPS).
 * Uses TomTom Routing API only when `useTomTomRouting` is true and TOMTOM_API_KEY is set;
 * otherwise uses cached district flow speeds with a deterministic road-factor fallback.
 */
export async function estimateTravelMinutes(
  from: { lat: number; lng: number; district?: string },
  to: { lat: number; lng: number; district?: string },
  traffic: TrafficSnapshot,
  useTomTomRouting = false
): Promise<number> {
  const distanceKm = computeDistanceKm(from.lat, from.lng, to.lat, to.lng);
  const apiKey = process.env.TOMTOM_API_KEY?.trim();

  if (useTomTomRouting && apiKey) {
    try {
      const url = `https://api.tomtom.com/routing/1/calculateRoute/${from.lat},${from.lng}:${to.lat},${to.lng}/json?traffic=true&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(TOMTOM_TIMEOUT_MS) });
      if (res.ok) {
        const data = (await res.json()) as {
          routes?: Array<{ summary?: { travelTimeInSeconds?: number } }>;
        };
        const travelSeconds = Number(data.routes?.[0]?.summary?.travelTimeInSeconds);
        if (Number.isFinite(travelSeconds) && travelSeconds > 0) {
          return Math.max(3, Math.round(travelSeconds / 60));
        }
      }
    } catch {
      // Fall through to deterministic flow-cache estimate
    }
  }

  const fromDistrict = findMatchingDistrict(traffic, from.district, from.lat, from.lng);
  const toDistrict = findMatchingDistrict(traffic, to.district, to.lat, to.lng);
  const speeds = [fromDistrict?.currentSpeed, toDistrict?.currentSpeed].filter(
    (s): s is number => typeof s === "number" && Number.isFinite(s) && s > 0
  );
  const avgDistrictSpeedKmh =
    speeds.length > 0 ? speeds.reduce((sum, s) => sum + s, 0) / speeds.length : 28;

  return Math.max(3, Math.round(((distanceKm * 1.35) / Math.max(12, avgDistrictSpeedKmh)) * 60));
}
