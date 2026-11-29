"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { ActivityIcon, WindIcon } from "@/components/Icons";
import { useLanguage } from "@/lib/i18n";
import { localizeCrowdLabel, localizeDistrict, localizePulse } from "@/lib/i18n-pulses";
import type { OsmPlace } from "@/lib/osm-places";
import {
  CrowdLevel,
  DistrictPm25,
  DistrictTraffic,
  EnvironmentSnapshot,
  Pulse,
  TrafficSnapshot,
} from "@/types/domain";

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

type MapLayerMode = "pm25" | "crowd";

function getAqiColor(pm25: number): string {
  if (pm25 <= 25) return "#0d7a5f";
  if (pm25 <= 37.5) return "#b45309";
  if (pm25 <= 75) return "#c84b31";
  return "#991b1b";
}

function getCrowdColor(level: CrowdLevel): string {
  if (level === "low") return "#0d7a5f";
  if (level === "moderate") return "#b45309";
  return "#c84b31";
}

function getCrowdPillClass(level: CrowdLevel): string {
  if (level === "low") return "pill-jade";
  if (level === "moderate") return "pill-amber";
  return "pill-terracotta";
}

function getCrowdLabelTh(level: CrowdLevel): string {
  if (level === "low") return "โล่ง";
  if (level === "moderate") return "คึกคัก";
  return "หนาแน่น";
}

function classifyCrowdLevel(score: number): CrowdLevel {
  if (score < 35) return "low";
  if (score <= 70) return "moderate";
  return "high";
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeClientCrowdForPulse(
  pulse: Pulse,
  traffic?: TrafficSnapshot
): { score: number; level: CrowdLevel; labelTh: string } | null {
  if (pulse.crowdLevel && typeof pulse.crowdScore === "number") {
    return {
      score: pulse.crowdScore,
      level: pulse.crowdLevel,
      labelTh: getCrowdLabelTh(pulse.crowdLevel),
    };
  }
  if (!traffic) return null;

  let matched: DistrictTraffic | null =
    traffic.districts.find((d) => d.district === pulse.district.trim()) ?? null;
  if (!matched && traffic.districts.length > 0) {
    matched = traffic.districts[0];
    let minDist = haversineKm(pulse.lat, pulse.lng, matched.lat, matched.lng);
    for (let i = 1; i < traffic.districts.length; i += 1) {
      const candidate = traffic.districts[i];
      const dist = haversineKm(pulse.lat, pulse.lng, candidate.lat, candidate.lng);
      if (dist < minDist) {
        minDist = dist;
        matched = candidate;
      }
    }
  }

  const trafficSignal = matched
    ? matched.congestionRatio * 100
    : Math.max(0, Math.min(100, traffic.averageCongestionPct));

  const reviewCount = Math.max(0, pulse.googleReviewCount ?? 0);
  const reviewScore = Math.min(65, (Math.log10(reviewCount + 1) / Math.log10(2001)) * 65);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(new Date());
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const hourDecimal = (Number.isFinite(rawHour) ? rawHour % 24 : 12) + (Number.isFinite(minute) ? minute : 0) / 60;
  const isWeekend = weekday === "Fri" || weekday === "Sat" || weekday === "Sun";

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
  const popularitySignal = Math.max(0, Math.min(100, reviewScore + peakBoost));
  const passSignal = Math.max(
    0,
    Math.min(100, (pulse.claimedPasses / Math.max(1, pulse.maxPasses)) * 100)
  );

  const score = Math.round(
    Math.max(0, Math.min(100, trafficSignal * 0.5 + popularitySignal * 0.3 + passSignal * 0.2))
  );
  const level = classifyCrowdLevel(score);
  return { score, level, labelTh: getCrowdLabelTh(level) };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function ChiangMaiPmMap({
  environment,
  traffic,
  pulses,
  osmPlaces = [],
}: {
  environment: EnvironmentSnapshot;
  traffic?: TrafficSnapshot;
  pulses: Pulse[];
  osmPlaces?: OsmPlace[];
}) {
  const { locale, isEn } = useLanguage();
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mapMode, setMapMode] = useState<MapLayerMode>("pm25");
  const [simulateHaze, setSimulateHaze] = useState(false);

  const effectivePm25 = simulateHaze ? 85.4 : environment.pm25;
  const districts: DistrictPm25[] = (environment.districts ?? []).map((d, i) =>
    simulateHaze
      ? {
          ...d,
          pm25: Math.round((78 + (i % 4) * 5.2) * 10) / 10,
          aqiCategory: "unhealthy",
          recommendIndoor: true,
        }
      : d
  );

  const trafficDistricts: DistrictTraffic[] = traffic?.districts ?? [];
  const avgCrowdLevel = classifyCrowdLevel(traffic?.averageCongestionPct ?? 0);

  // Initialize Leaflet Map once on mount so tiles stay loaded across 5s dashboard refreshes
  useEffect(() => {
    const container = mapRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [18.792, 98.978],
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Update District PM2.5 or Crowd Density zones & Pulse markers without tearing down the map
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (mapMode === "pm25") {
      for (const d of districts) {
        const color = getAqiColor(d.pm25);
        L.circle([d.lat, d.lng], {
          radius: 950,
          color,
          weight: 1.5,
          fillColor: color,
          fillOpacity: simulateHaze ? 0.32 : Math.min(0.28, Math.max(0.1, d.pm25 / 150)),
        })
          .bindTooltip(
            `<strong>${escapeHtml(localizeDistrict(d.district, locale))}</strong><br/>PM2.5: ${d.pm25} µg/m³`,
            { direction: "top" }
          )
          .addTo(group);
      }
    } else {
      for (const d of trafficDistricts) {
        const color = getCrowdColor(d.crowdLevel);
        const label = localizeCrowdLabel(d.crowdLevel, locale);
        L.circle([d.lat, d.lng], {
          radius: 950,
          color,
          weight: 1.75,
          fillColor: color,
          fillOpacity: Math.min(0.36, Math.max(0.14, d.crowdScore / 220)),
        })
          .bindTooltip(
            isEn
              ? `<strong>${escapeHtml(localizeDistrict(d.district, locale))}</strong><br/>Forecast: ${escapeHtml(label)} (${d.crowdScore}%) • Speed ${d.currentSpeed} km/h`
              : `<strong>${escapeHtml(d.district)}</strong><br/>คาดการณ์: ${escapeHtml(label)} (${d.crowdScore}%) • ความเร็วรถ ${d.currentSpeed} km/h`,
            { direction: "top" }
          )
          .addTo(group);
      }
    }

    for (const rawPulse of pulses) {
      const p = localizePulse(rawPulse, locale);
      const pinColor = p.setting === "indoor" ? "#0d7a5f" : "#c84b31";
      const crowd = computeClientCrowdForPulse(rawPulse, traffic);
      const crowdBadgeHtml = crowd
        ? `<div style="font-size:0.75rem;font-weight:700;color:${getCrowdColor(crowd.level)};margin-bottom:4px">${
            isEn ? "Forecast" : "คาดการณ์"
          }: ${escapeHtml(localizeCrowdLabel(crowd.level, locale))} (${crowd.score}%)</div>`
        : "";
      const settingLabel =
        p.setting === "indoor"
          ? isEn
            ? "Indoor"
            : "ในร่ม (Indoor)"
          : isEn
            ? "Outdoor"
            : "กลางแจ้ง";
      const popupHtml = `
        <div style="font-family:system-ui,sans-serif;min-width:195px;line-height:1.45">
          <div style="font-weight:700;font-size:0.85rem;margin-bottom:4px">${escapeHtml(p.title)}</div>
          <div style="font-size:0.75rem;color:#464e5c;margin-bottom:4px">
            ${escapeHtml(localizeDistrict(p.district, locale))} • ${settingLabel} • ${p.startsAt}-${p.endsAt}
          </div>
          ${crowdBadgeHtml}
          <div style="font-size:0.75rem;font-weight:600;color:#0d7a5f;margin-bottom:6px">${escapeHtml(p.passPerk)}</div>
          ${p.googleMapsUrl ? `<a href="${escapeHtml(p.googleMapsUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:0.75rem;color:#c84b31;font-weight:700">${isEn ? "Open in Google Maps" : "เปิดใน Google Maps"} ↗</a>` : ""}
        </div>
      `;
      L.circleMarker([p.lat, p.lng], {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: pinColor,
        fillOpacity: 0.95,
      })
        .bindPopup(popupHtml)
        .addTo(group);
    }

    for (const place of osmPlaces) {
      const popupHtml = `
        <div style="font-family:system-ui,sans-serif;min-width:170px;line-height:1.4">
          <div style="font-size:0.75rem;font-weight:700;color:#464e5c;text-transform:uppercase">OSM • ${escapeHtml(place.category)}</div>
          <div style="font-weight:700;font-size:0.85rem;margin:2px 0 6px">${escapeHtml(place.name)}</div>
          <a href="${escapeHtml(place.googleMapsUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:0.75rem;color:#c84b31;font-weight:700">${isEn ? "Open in Google Maps" : "เปิดใน Google Maps"} ↗</a>
        </div>
      `;
      L.circleMarker([place.lat, place.lng], {
        radius: 4.5,
        color: "#ffffff",
        weight: 1.5,
        fillColor: "#464e5c",
        fillOpacity: 0.8,
      })
        .bindPopup(popupHtml)
        .addTo(group);
    }
  }, [environment, traffic, pulses, osmPlaces, simulateHaze, mapMode, locale, isEn]);

  // Animated PM2.5 Dust Particle Overlay Canvas (active only in PM2.5 mode)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (mapMode !== "pm25") {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener("resize", resize);

    const count = Math.min(180, Math.max(18, Math.round(effectivePm25 * 1.9)));
    const hazeAlpha = simulateHaze ? 0.16 : Math.min(0.14, effectivePm25 / 450);

    const particles: DustParticle[] = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: 0.25 + Math.random() * (effectivePm25 > 37.5 ? 0.85 : 0.4),
      vy: -0.15 + Math.random() * 0.35,
      r: 1 + Math.random() * (effectivePm25 > 37.5 ? 2.4 : 1.5),
      alpha: Math.min(0.75, 0.18 + (effectivePm25 / 120) * Math.random()),
    }));

    const drawFrame = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (hazeAlpha > 0.01) {
        ctx.fillStyle =
          effectivePm25 > 37.5
            ? `rgba(180, 110, 40, ${hazeAlpha})`
            : `rgba(255, 255, 255, ${hazeAlpha * 0.3})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      for (const pt of particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        if (pt.x > canvas.width) pt.x = 0;
        if (pt.y > canvas.height) pt.y = 0;
        if (pt.y < 0) pt.y = canvas.height;

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fillStyle =
          effectivePm25 > 37.5
            ? `rgba(168, 86, 30, ${pt.alpha})`
            : `rgba(13, 122, 95, ${pt.alpha * 0.55})`;
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [effectivePm25, simulateHaze, mapMode]);

  return (
    <section className="sheet sheet-pad" style={{ display: "grid", gap: "0.9rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
            {mapMode === "pm25" ? <WindIcon /> : <ActivityIcon />}
            <span>
              {mapMode === "pm25"
                ? isEn
                  ? "Live Chiang Mai PM2.5 Map"
                  : "แผนที่ PM2.5 เชียงใหม่แบบเรียลไทม์"
                : isEn
                  ? "Chiang Mai District Crowd Map"
                  : "แผนที่ความหนาแน่นรายย่านเชียงใหม่"}
            </span>
          </h2>
          <p className="muted" style={{ margin: "0.2rem 0 0", fontSize: "0.82rem" }}>
            {mapMode === "pm25"
              ? isEn
                ? `${pulses.length} Hidden Gems • Tap a zone or pin for details`
                : `พิกัดลับ ${pulses.length} จุด • แตะวงสีหรือหมุดเพื่อดูรายละเอียด`
              : isEn
                ? `${trafficDistricts.length} districts covered • Tap a zone or pin for details`
                : `ครอบคลุม ${trafficDistricts.length} ย่าน • แตะวงสีหรือหมุดเพื่อดูรายละเอียด`}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          <div role="group" aria-label={isEn ? "Map layer mode" : "โหมดแผนที่"} style={{ display: "inline-flex", gap: "0.3rem" }}>
            <button
              type="button"
              className={`chip ${mapMode === "pm25" ? "chip-ink-active" : ""}`}
              onClick={() => setMapMode("pm25")}
            >
              {isEn ? "PM2.5 Zones" : "PM2.5 รายย่าน"}
            </button>
            <button
              type="button"
              className={`chip ${mapMode === "crowd" ? "chip-ink-active" : ""}`}
              onClick={() => setMapMode("crowd")}
            >
              {isEn ? "Crowd Density" : "ความหนาแน่น"}
            </button>
          </div>

          {mapMode === "pm25" ? (
            <>
              <span className={effectivePm25 > 37.5 ? "pill pill-amber mono" : "pill pill-jade mono"}>
                {simulateHaze
                  ? isEn
                    ? "Simulated Haze: "
                    : "จำลองฝุ่นสูง: "
                  : "PM2.5: "}
                {effectivePm25} µg/m³ (
                {effectivePm25 > 37.5
                  ? isEn
                    ? "Indoor Advised"
                    : "แนะนำในร่ม"
                  : isEn
                    ? "Clean Air"
                    : "อากาศดี"}
                )
              </span>
              <button
                type="button"
                className={`btn btn-sm ${simulateHaze ? "btn-primary" : "btn-outline"}`}
                onClick={() => setSimulateHaze((prev) => !prev)}
              >
                {simulateHaze
                  ? isEn
                    ? "Reset Haze Sim"
                    : "ปิดจำลองฝุ่นสูง"
                  : isEn
                    ? "Simulate High Haze"
                    : "จำลองฝุ่นสูง"}
              </button>
            </>
          ) : (
            <span className={`pill ${getCrowdPillClass(avgCrowdLevel)} mono`}>
              {isEn ? "Chiang Mai Avg: " : "เฉลี่ยเชียงใหม่: "}
              {traffic?.averageCongestionPct ?? 0}% ({localizeCrowdLabel(avgCrowdLevel, locale)})
            </span>
          )}
        </div>
      </div>

      {/* District Chips */}
      {mapMode === "pm25" && districts.length > 0 && (
        <div className="chip-row map-district-chips">
          {districts.map((d) => (
            <span
              key={d.district}
              className={`pill ${d.pm25 > 37.5 ? "pill-amber" : "pill-jade"} mono`}
            >
              {localizeDistrict(d.district, locale)}: {d.pm25} µg/m³
            </span>
          ))}
        </div>
      )}

      {mapMode === "crowd" && trafficDistricts.length > 0 && (
        <div className="chip-row map-district-chips">
          {trafficDistricts.map((d) => (
            <span
              key={d.district}
              className={`pill ${getCrowdPillClass(d.crowdLevel)} mono`}
            >
              {localizeDistrict(d.district, locale)}: {localizeCrowdLabel(d.crowdLevel, locale)} ({d.crowdScore}%)
            </span>
          ))}
        </div>
      )}

      <div className="map-stage">
        <div ref={mapRef} style={{ width: "100%", height: "100%" }} />
        <canvas ref={canvasRef} className="dust-canvas" aria-hidden="true" />
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", fontSize: "0.78rem" }} className="muted">
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <span>{isEn ? "● Green = Indoor Hidden Gem" : "● เขียว = พิกัดลับในร่ม"}</span>
          <span>{isEn ? "● Terracotta = Outdoor Hidden Gem" : "● ส้มอิฐ = พิกัดลับกลางแจ้ง"}</span>
          <span>
            {isEn
              ? `● Gray = OpenStreetMap Places (${osmPlaces.length})`
              : `● เทา = สถานที่จาก OpenStreetMap (${osmPlaces.length} จุด)`}
          </span>
          {mapMode === "pm25" ? (
            <span>{isEn ? "◯ Ring = District PM2.5" : "◯ วงสี = PM2.5 รายย่าน"}</span>
          ) : (
            <>
              <span style={{ color: "var(--jade)", fontWeight: 600 }}>
                {isEn ? "◯ Quiet (<35%)" : "◯ โล่ง (<35%)"}
              </span>
              <span style={{ color: "var(--amber)", fontWeight: 600 }}>
                {isEn ? "◯ Lively (35–70%)" : "◯ คึกคัก (35–70%)"}
              </span>
              <span style={{ color: "var(--terracotta)", fontWeight: 600 }}>
                {isEn ? "◯ Busy (>70%)" : "◯ หนาแน่น (>70%)"}
              </span>
            </>
          )}
        </div>
        <span>
          {isEn ? "Source: " : "ที่มา: "}
          {mapMode === "pm25" ? environment.source : traffic?.source ?? "Baseline Peak-Hour Model"}
        </span>
      </div>
    </section>
  );
}
