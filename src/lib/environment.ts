import { EnvironmentSnapshot } from "@/types/domain";

let cachedSnapshot: EnvironmentSnapshot | null = null;
let cacheExpiresAt = 0;
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes cache to keep cost & latency near zero

/**
 * Fetches real Chiang Mai PM2.5 data (Open-Meteo Air Quality API — free, no key required)
 * with 15-minute in-memory caching.
 */
export async function getChiangMaiEnvironment(): Promise<EnvironmentSnapshot> {
  const now = Date.now();
  if (cachedSnapshot && now < cacheExpiresAt) {
    return cachedSnapshot;
  }

  try {
    const res = await fetch(
      "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=18.7883&longitude=98.9853&current=pm2_5",
      { next: { revalidate: 900 } }
    );
    const data = await res.json();
    const pm25 = Number(data?.current?.pm2_5 ?? 25);

    const aqiCategory: EnvironmentSnapshot["aqiCategory"] =
      pm25 <= 25
        ? "good"
        : pm25 <= 37.5
          ? "moderate"
          : pm25 <= 75
            ? "unhealthy_sensitive"
            : "unhealthy";

    cachedSnapshot = {
      city: "Chiang Mai",
      pm25: Math.round(pm25 * 10) / 10,
      aqiCategory,
      recommendIndoor: pm25 > 37.5,
      source: "Open-Meteo Air Quality (Chiang Mai 18.79°N, 98.99°E)",
      fetchedAt: new Date().toISOString(),
    };
    cacheExpiresAt = now + CACHE_TTL_MS;
    return cachedSnapshot;
  } catch {
    return {
      city: "Chiang Mai",
      pm25: 28,
      aqiCategory: "moderate",
      recommendIndoor: false,
      source: "Fallback (Chiang Mai)",
      fetchedAt: new Date().toISOString(),
    };
  }
}
