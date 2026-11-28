export interface OsmPlace {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  googleMapsUrl: string;
}

let cachedPlaces: OsmPlace[] | null = null;
let cacheExpiresAt = 0;
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes cache

/**
 * Fetches real Chiang Mai cafes, galleries, museums, and markets from
 * OpenStreetMap Overpass API (100% free, zero API key required).
 */
export async function getChiangMaiOsmPlaces(): Promise<OsmPlace[]> {
  const now = Date.now();
  if (cachedPlaces && now < cacheExpiresAt) {
    return cachedPlaces;
  }

  // Bounding box around central Chiang Mai (Nimman, Old City, Chang Moi, Wat Ket, Suthep)
  const query = `
    [out:json][timeout:6];
    (
      node["amenity"="cafe"]["name"](18.765,98.945,18.815,99.015);
      node["tourism"~"gallery|museum"]["name"](18.765,98.945,18.815,99.015);
      node["amenity"="marketplace"]["name"](18.765,98.945,18.815,99.015);
    );
    out body 35;
  `;

  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "Painaidee_CNX/1.0",
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return cachedPlaces ?? [];
    }

    const data = (await res.json()) as {
      elements?: Array<{
        id: number;
        lat?: number;
        lon?: number;
        tags?: { name?: string; amenity?: string; tourism?: string };
      }>;
    };

    const places: OsmPlace[] = (data.elements ?? [])
      .filter((el) => el.lat && el.lon && el.tags?.name)
      .slice(0, 30)
      .map((el) => {
        const lat = Number(el.lat);
        const lng = Number(el.lon);
        const category =
          el.tags?.tourism || el.tags?.amenity || "place";
        return {
          id: `osm-${el.id}`,
          name: String(el.tags?.name),
          category,
          lat,
          lng,
          googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
        };
      });

    cachedPlaces = places;
    cacheExpiresAt = now + CACHE_TTL_MS;
    return places;
  } catch {
    return cachedPlaces ?? [];
  }
}
