"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { WindIcon } from "@/components/Icons";
import type { OsmPlace } from "@/lib/osm-places";
import { DistrictPm25, EnvironmentSnapshot, Pulse } from "@/types/domain";

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

function getAqiColor(pm25: number): string {
  if (pm25 <= 25) return "#0d7a5f";
  if (pm25 <= 37.5) return "#b45309";
  if (pm25 <= 75) return "#c84b31";
  return "#991b1b";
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
  pulses,
  osmPlaces = [],
}: {
  environment: EnvironmentSnapshot;
  pulses: Pulse[];
  osmPlaces?: OsmPlace[];
}) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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

  // Update District PM2.5 zones & Pulse markers without tearing down the map
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const d of districts) {
      const color = getAqiColor(d.pm25);
      L.circle([d.lat, d.lng], {
        radius: 950,
        color,
        weight: 1.5,
        fillColor: color,
        fillOpacity: simulateHaze ? 0.32 : Math.min(0.28, Math.max(0.1, d.pm25 / 150)),
      })
        .bindTooltip(`<strong>${escapeHtml(d.district)}</strong><br/>PM2.5: ${d.pm25} µg/m³`, {
          direction: "top",
        })
        .addTo(group);
    }

    for (const p of pulses) {
      const pinColor = p.setting === "indoor" ? "#0d7a5f" : "#c84b31";
      const popupHtml = `
        <div style="font-family:system-ui,sans-serif;min-width:190px;line-height:1.4">
          <div style="font-weight:700;font-size:13px;margin-bottom:4px">${escapeHtml(p.title)}</div>
          <div style="font-size:12px;color:#464e5c;margin-bottom:4px">
            ${escapeHtml(p.district)} • ${p.setting === "indoor" ? "ในร่ม (Indoor)" : "กลางแจ้ง"} • ${p.startsAt}-${p.endsAt}
          </div>
          <div style="font-size:12px;font-weight:600;color:#0d7a5f;margin-bottom:6px">${escapeHtml(p.passPerk)}</div>
          ${p.googleMapsUrl ? `<a href="${escapeHtml(p.googleMapsUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:#c84b31;font-weight:700">เปิดใน Google Maps ↗</a>` : ""}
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
          <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase">OSM • ${escapeHtml(place.category)}</div>
          <div style="font-weight:700;font-size:13px;margin:2px 0 6px">${escapeHtml(place.name)}</div>
          <a href="${escapeHtml(place.googleMapsUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:#c84b31;font-weight:700">เปิดใน Google Maps ↗</a>
        </div>
      `;
      L.circleMarker([place.lat, place.lng], {
        radius: 4.5,
        color: "#ffffff",
        weight: 1.5,
        fillColor: "#475569",
        fillOpacity: 0.8,
      })
        .bindPopup(popupHtml)
        .addTo(group);
    }
  }, [environment, pulses, osmPlaces, simulateHaze]);

  // Animated PM2.5 Dust Particle Overlay Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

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
  }, [effectivePm25, simulateHaze]);

  return (
    <section className="sheet sheet-pad" style={{ display: "grid", gap: "0.9rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <WindIcon />
            <span>Live Chiang Mai PM2.5 Map &amp; Dust Overlay</span>
          </h2>
          <p className="muted" style={{ margin: "0.2rem 0 0", fontSize: "0.84rem" }}>
            แผนที่ Open-Meteo PM2.5 รายย่านจริง + เอฟเฟกต์อนุภาคฝุ่นตามค่าความเข้มข้น และพิกัด Pulse ทั้ง {pulses.length} จุด
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          <span className={effectivePm25 > 37.5 ? "pill pill-amber mono" : "pill pill-jade mono"}>
            PM2.5: {effectivePm25} µg/m³ ({effectivePm25 > 37.5 ? "Indoor Boost ON" : "อากาศดี"})
          </span>
          <button
            type="button"
            className={`btn btn-sm ${simulateHaze ? "btn-primary" : "btn-outline"}`}
            onClick={() => setSimulateHaze((prev) => !prev)}
          >
            {simulateHaze ? "ปิดโหมดจำลองฝุ่นสูง" : "จำลองฝุ่นสูง (PM2.5 85 µg/m³)"}
          </button>
        </div>
      </div>

      {/* District PM2.5 Chips */}
      {districts.length > 0 && (
        <div className="chip-row">
          {districts.map((d) => (
            <span
              key={d.district}
              className={`pill ${d.pm25 > 37.5 ? "pill-amber" : "pill-jade"} mono`}
            >
              {d.district}: {d.pm25} µg/m³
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
          <span>● เขียว = Verified Pulse ในร่ม</span>
          <span>● ส้มอิฐ = Verified Pulse กลางแจ้ง</span>
          <span>● เทา = ร้านค้าจริงจาก OpenStreetMap ({osmPlaces.length} จุด)</span>
          <span>◯ วงสี = PM2.5 รายย่าน (Open-Meteo)</span>
        </div>
        <span>Source: {environment.source}</span>
      </div>
    </section>
  );
}
