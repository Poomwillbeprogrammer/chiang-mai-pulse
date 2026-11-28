import { DistrictPm25, EnvironmentSnapshot } from "@/types/domain";

let cachedSnapshot: EnvironmentSnapshot | null = null;
let cacheExpiresAt = 0;
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes cache to keep cost & latency near zero

const CHIANG_MAI_DISTRICTS = [
  { district: "นิมมาน", lat: 18.7975, lng: 98.9678 },
  { district: "คูเมือง", lat: 18.7883, lng: 98.9853 },
  { district: "สันติธรรม", lat: 18.8012, lng: 98.9756 },
  { district: "ช้างม่อย", lat: 18.7905, lng: 98.9961 },
  { district: "วัดเกต", lat: 18.7897, lng: 99.0044 },
  { district: "สุเทพ", lat: 18.7764, lng: 98.9482 },
  { district: "แม่ริม", lat: 18.9125, lng: 98.9438 },
] as const;

function classifyPm25(pm25: number): EnvironmentSnapshot["aqiCategory"] {
  if (pm25 <= 25) return "good";
  if (pm25 <= 37.5) return "moderate";
  if (pm25 <= 75) return "unhealthy_sensitive";
  return "unhealthy";
}

function buildFallbackDistricts(): DistrictPm25[] {
  const offsets = [2.1, 1.4, 2.8, 1.9, 1.2, -1.5, -3.2];
  const base = 26;
  return CHIANG_MAI_DISTRICTS.map((d, idx) => {
    const pm25 = Math.round(Math.max(4, base + offsets[idx]) * 10) / 10;
    return {
      district: d.district,
      lat: d.lat,
      lng: d.lng,
      pm25,
      aqiCategory: classifyPm25(pm25),
      recommendIndoor: pm25 > 37.5,
    };
  });
}

/**
 * Fetches real Chiang Mai PM2.5 data across 7 districts in a single batched Open-Meteo request
 * (free, no key required) with 15-minute in-memory caching.
 */
export async function getChiangMaiEnvironment(): Promise<EnvironmentSnapshot> {
  const now = Date.now();
  if (cachedSnapshot && now < cacheExpiresAt) {
    return cachedSnapshot;
  }

  try {
    const lats = CHIANG_MAI_DISTRICTS.map((d) => d.lat).join(",");
    const lngs = CHIANG_MAI_DISTRICTS.map((d) => d.lng).join(",");
    const res = await fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm2_5`,
      { next: { revalidate: 900 } }
    );
    const raw = await res.json();
    const rows: Array<{ current?: { pm2_5?: number } }> = Array.isArray(raw) ? raw : [raw];

    const districts: DistrictPm25[] = CHIANG_MAI_DISTRICTS.map((d, idx) => {
      const pmVal = Number(rows[idx]?.current?.pm2_5 ?? rows[0]?.current?.pm2_5 ?? 25);
      const pm25 = Math.round(pmVal * 10) / 10;
      return {
        district: d.district,
        lat: d.lat,
        lng: d.lng,
        pm25,
        aqiCategory: classifyPm25(pm25),
        recommendIndoor: pm25 > 37.5,
      };
    });

    const avgPm25 =
      Math.round(
        (districts.reduce((sum, d) => sum + d.pm25, 0) / districts.length) * 10
      ) / 10;

    cachedSnapshot = {
      city: "Chiang Mai",
      pm25: avgPm25,
      aqiCategory: classifyPm25(avgPm25),
      recommendIndoor: avgPm25 > 37.5,
      source: "Open-Meteo Air Quality (7 Chiang Mai Districts)",
      fetchedAt: new Date().toISOString(),
      districts,
    };
    cacheExpiresAt = now + CACHE_TTL_MS;
    return cachedSnapshot;
  } catch {
    const districts = buildFallbackDistricts();
    return {
      city: "Chiang Mai",
      pm25: 26.2,
      aqiCategory: "moderate",
      recommendIndoor: false,
      source: "Fallback (Chiang Mai)",
      fetchedAt: new Date().toISOString(),
      districts,
    };
  }
}
