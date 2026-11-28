"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  ClockIcon,
  ExternalLinkIcon,
  MapPinIcon,
  RouteIcon,
  SearchIcon,
  ShieldCheckIcon,
  StarIcon,
  TicketIcon,
  WindIcon,
} from "@/components/Icons";
import { InstantPassDesk } from "@/components/InstantPassDesk";
import { EnvironmentSnapshot, Pulse } from "@/types/domain";

const DISTRICTS = ["ทุกย่าน", "นิมมาน", "คูเมือง", "ช้างม่อย", "สุเทพ", "แม่ริม", "สันติธรรม", "วัดเกต"];

const VIBE_CHIPS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "indoor", label: "ในร่มหลบฝุ่น" },
  { key: "cafe", label: "คาเฟ่ชิลล์" },
  { key: "art", label: "อาร์ต & คราฟต์" },
  { key: "music", label: "ดนตรีสด" },
  { key: "market", label: "ตลาด & ธรรมชาติ" },
] as const;

const TIME_SLOTS = [
  { key: "all", label: "ทุกช่วงเวลา" },
  { key: "morning", label: "เช้า 07:00–12:00", startMin: 7 * 60, endMin: 12 * 60 },
  { key: "afternoon", label: "บ่าย 12:00–17:00", startMin: 12 * 60, endMin: 17 * 60 },
  { key: "evening", label: "เย็น/ค่ำ 17:00–23:00", startMin: 17 * 60, endMin: 23 * 60 },
] as const;

const TRIP_DURATIONS = [
  { hours: 0, label: "ปิดโหมดทริป", stops: 0 },
  { hours: 2, label: "ทริปสั้น 2 ชม. (2 จุด)", stops: 2 },
  { hours: 4, label: "ครึ่งวัน 4 ชม. (3 จุด)", stops: 3 },
  { hours: 8, label: "เต็มวัน 8 ชม. (4 จุด)", stops: 4 },
] as const;

const CATEGORY_TH: Record<Pulse["category"], string> = {
  workshop: "เวิร์กชอป",
  art: "นิทรรศการ",
  music: "ดนตรี",
  cafe: "คาเฟ่",
  market: "ตลาดท้องถิ่น",
  nature: "ธรรมชาติ",
};

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 10 * 60;
  return h * 60 + m;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function ExplorerLedger({
  pulses,
  env,
}: {
  pulses: Pulse[];
  env: EnvironmentSnapshot;
}) {
  const [vibe, setVibe] = useState<(typeof VIBE_CHIPS)[number]["key"]>("all");
  const [districtFilter, setDistrictFilter] = useState("ทุกย่าน");
  const [timeSlot, setTimeSlot] = useState<(typeof TIME_SLOTS)[number]["key"]>("all");
  const [tripHours, setTripHours] = useState<number>(0);
  const [search, setSearch] = useState("");

  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [cardPasses, setCardPasses] = useState<Record<string, string>>({});
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  const [openReviews, setOpenReviews] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const slotObj = TIME_SLOTS.find((t) => t.key === timeSlot);

    return pulses
      .filter((p) => {
        if (vibe === "indoor") return p.setting === "indoor";
        if (vibe === "cafe") return p.category === "cafe";
        if (vibe === "art") return p.category === "art" || p.category === "workshop";
        if (vibe === "music") return p.category === "music";
        if (vibe === "market") return p.category === "market" || p.category === "nature";
        return true;
      })
      .filter((p) => (districtFilter === "ทุกย่าน" ? true : p.district === districtFilter))
      .filter((p) => {
        if (!slotObj || slotObj.key === "all") return true;
        const pStart = toMinutes(p.startsAt);
        const pEnd = toMinutes(p.endsAt);
        return pStart < slotObj.endMin && pEnd > slotObj.startMin;
      })
      .filter((p) => {
        if (!q) return true;
        return `${p.title} ${p.description} ${p.passPerk} ${p.district} ${CATEGORY_TH[p.category]}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (env.recommendIndoor && a.setting !== b.setting) {
          return a.setting === "indoor" ? -1 : 1;
        }
        return (b.googleRating ?? 4.7) - (a.googleRating ?? 4.7);
      });
  }, [pulses, vibe, districtFilter, timeSlot, search, env.recommendIndoor]);

  // Curate a sequence of nearby Pulses into a Trip based on selected duration
  const plannedTrip = useMemo(() => {
    const config = TRIP_DURATIONS.find((t) => t.hours === tripHours);
    if (!config || config.stops === 0 || filtered.length === 0) return [];

    const pool = [...filtered].sort((a, b) => {
      if (env.recommendIndoor && a.setting !== b.setting) {
        return a.setting === "indoor" ? -1 : 1;
      }
      return toMinutes(a.startsAt) - toMinutes(b.startsAt);
    });

    const chosen: Array<{ pulse: Pulse; distanceFromPrevKm: number }> = [];
    const first = pool.shift();
    if (!first) return [];
    chosen.push({ pulse: first, distanceFromPrevKm: 0 });

    while (chosen.length < config.stops && pool.length > 0) {
      const last = chosen[chosen.length - 1].pulse;
      pool.sort(
        (a, b) =>
          haversineKm(last.lat, last.lng, a.lat, a.lng) -
          haversineKm(last.lat, last.lng, b.lat, b.lng)
      );
      const next = pool.shift()!;
      chosen.push({
        pulse: next,
        distanceFromPrevKm: haversineKm(last.lat, last.lng, next.lat, next.lng),
      });
    }
    return chosen;
  }, [filtered, tripHours, env.recommendIndoor]);

  async function claimPassFor(pulseId: string) {
    setClaimingId(pulseId);
    setCardErrors((prev) => ({ ...prev, [pulseId]: "" }));
    try {
      const res = await fetch("/api/passes/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pulseId, explorerId: `web-${Date.now()}` }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCardErrors((prev) => ({ ...prev, [pulseId]: data.error ?? "ออก Pass ไม่สำเร็จ" }));
      } else {
        setCardPasses((prev) => ({ ...prev, [pulseId]: data.pass.signature }));
      }
    } catch {
      setCardErrors((prev) => ({ ...prev, [pulseId]: "เชื่อมต่อ API ไม่สำเร็จ" }));
    } finally {
      setClaimingId(null);
    }
  }

  return (
    <div style={{ display: "grid", gap: "1.4rem" }}>
      {/* Hero Split: Doi Suthep Terracotta Banner + Instant Pass Desk */}
      <section className="split-hero">
        <div className="hero-banner">
          <img
            src="/images/hero-doi-suthep.jpg"
            alt="วัดพระธาตุดอยสุเทพและทิวเขาเชียงใหม่"
            className="hero-bg-img"
          />
          <div className="hero-scrim" aria-hidden="true" />
          <div className="hero-content">
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <h1 className="hero-title">วันนี้ไปแอ่วไหนดี?</h1>
              <div className="hero-env-pill">
                <WindIcon width={15} height={15} style={{ color: env.recommendIndoor ? "var(--amber)" : "var(--jade)" }} />
                <span className="mono">{env.pm25} µg/m³</span>
                <span>•</span>
                <span style={{ color: env.recommendIndoor ? "var(--amber)" : "var(--jade)" }}>
                  {env.recommendIndoor ? "ฝุ่นสูง แนะนำในร่ม" : "อากาศดีมาก"}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: "0.92rem", color: "rgba(255,255,255,0.92)", maxWidth: "46ch" }}>
                ค้นหา Pulse ลับในเชียงใหม่ด้วย LINE OA ไม่ต้องโหลดแอป คำนวณระยะทางใน RAM ไม่เก็บพิกัด GPS (PDPA)
              </p>
            </div>

            <div className="quick-vibe-bar">
              <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--terracotta)" }}>
                Quick-Vibe
              </span>
              <SearchIcon width={15} height={15} style={{ color: "var(--ink-3)" }} />
              <input
                type="search"
                className="quick-vibe-input"
                placeholder="พิมพ์ฟีลที่อยากไป เช่น กาแฟ, เซรามิก, ดนตรี..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="ค้นหา Quick-Vibe"
              />
              <span className="pill pill-jade">
                <ShieldCheckIcon width={12} height={12} />
                <span>Zero-GPS</span>
              </span>
            </div>
          </div>
        </div>

        <InstantPassDesk pulses={pulses} />
      </section>

      {/* Filter Bar: District + Quick-Vibe + Time Window + Trip Duration */}
      <section className="sheet" style={{ padding: "1rem 1.15rem", display: "grid", gap: "0.75rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.65rem" }}>
          <div className="chip-row" role="group" aria-label="กรองตามย่านเชียงใหม่">
            {DISTRICTS.map((d) => (
              <button
                key={d}
                type="button"
                className={`chip ${districtFilter === d ? "chip-active" : ""}`}
                onClick={() => setDistrictFilter(d)}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="chip-row" role="group" aria-label="กรองตามฟีล">
            {VIBE_CHIPS.map((v) => (
              <button
                key={v.key}
                type="button"
                className={`chip ${vibe === v.key ? "chip-ink-active" : ""}`}
                onClick={() => setVibe(v.key)}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", paddingTop: "0.65rem", borderTop: "1px solid var(--rule)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.8rem", fontWeight: 700, color: "var(--ink-2)" }}>
              <ClockIcon />
              <span>ช่วงเวลา:</span>
            </span>
            {TIME_SLOTS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`chip ${timeSlot === t.key ? "chip-ink-active" : ""}`}
                onClick={() => setTimeSlot(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.8rem", fontWeight: 700, color: "var(--terracotta)" }}>
              <RouteIcon />
              <span>จัดทริปอัตโนมัติ:</span>
            </span>
            {TRIP_DURATIONS.map((td) => (
              <button
                key={td.hours}
                type="button"
                className={`chip ${tripHours === td.hours ? "chip-active" : ""}`}
                onClick={() => setTripHours(td.hours)}
              >
                {td.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Recommended Trip Itinerary Panel */}
      {tripHours > 0 && plannedTrip.length > 0 && (
        <section className="trip-panel" aria-label="แผนการเที่ยวแบบเป็นทริป">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
            <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <RouteIcon style={{ color: "var(--terracotta)" }} />
              <span>
                ทริปแนะนำ {tripHours} ชม. ({plannedTrip.length} จุดใกล้กันในเชียงใหม่)
              </span>
            </h2>
            <span className="pill pill-jade">
              {env.recommendIndoor ? "คัดในร่มหลบฝุ่น PM2.5 ให้ก่อน" : "เรียงตามเวลาและระยะทางใกล้สุด"}
            </span>
          </div>

          <div className="trip-stops">
            {plannedTrip.map(({ pulse, distanceFromPrevKm }, idx) => {
              const code = cardPasses[pulse.id];
              return (
                <div key={pulse.id} className="trip-stop">
                  <div style={{ display: "grid", gap: "0.3rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem" }}>
                      <span className="pill pill-terracotta mono">จุดที่ {idx + 1}</span>
                      <span className="mono muted" style={{ fontSize: "0.75rem" }}>
                        {pulse.startsAt}–{pulse.endsAt}
                        {idx > 0 ? ` • +${distanceFromPrevKm} กม.` : ""}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>{pulse.title}</div>
                    <div className="muted" style={{ fontSize: "0.8rem" }}>
                      {pulse.district} • {pulse.setting === "indoor" ? "ในร่ม" : "กลางแจ้ง"} • ★ {pulse.googleRating?.toFixed(1) ?? "4.8"}
                    </div>
                    <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--jade)" }}>
                      {pulse.passPerk}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", marginTop: "0.35rem" }}>
                    {code ? (
                      <Link href={`/host?code=${code}`} className="btn btn-jade btn-sm" style={{ width: "100%" }}>
                        <span className="mono">{code}</span>
                        <ArrowRightIcon />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ width: "100%" }}
                        onClick={() => claimPassFor(pulse.id)}
                        disabled={claimingId === pulse.id}
                      >
                        <TicketIcon width={13} height={13} />
                        <span>{claimingId === pulse.id ? "กำลังออก..." : "รับ Pass จุดนี้"}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3-Column Photo Cards Grid */}
      <section style={{ display: "grid", gap: "0.85rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <h2 className="section-title">
            สถานที่ &amp; กิจกรรมแนะนำ ({filtered.length}/{pulses.length})
          </h2>
          <span className="muted" style={{ fontSize: "0.84rem" }}>
            พร้อมคะแนนรีวิว Google Maps และสิทธิ์ Pass ใช้ครั้งเดียว
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="sheet sheet-pad muted" style={{ textAlign: "center" }}>
            ไม่พบ Pulse ที่ตรงกับเงื่อนไขเวลา ย่าน หรือคำค้นหา ลองปรับตัวกรองด้านบน
          </div>
        ) : (
          <div className="pulse-grid">
            {filtered.map((pulse) => {
              const remaining = Math.max(0, pulse.maxPasses - pulse.claimedPasses);
              const code = cardPasses[pulse.id];
              const err = cardErrors[pulse.id];
              const showReviews = Boolean(openReviews[pulse.id]);

              return (
                <article key={pulse.id} className="pulse-card">
                  <div>
                    <div className="pulse-media">
                      <img
                        src={pulse.imageUrl || `/images/cat-${pulse.category}.jpg`}
                        alt={pulse.title}
                        loading="lazy"
                      />
                      <div className="pulse-media-badges">
                        <span className={`media-tag ${pulse.setting === "indoor" ? "media-tag-jade" : "media-tag-amber"}`}>
                          {pulse.setting === "indoor" ? "ในร่ม (Indoor)" : "กลางแจ้ง"}
                        </span>
                        <span className="media-tag">{CATEGORY_TH[pulse.category]}</span>
                      </div>
                    </div>

                    <div className="pulse-body">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
                        <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, lineHeight: 1.3 }}>
                          {pulse.title}
                        </h3>
                        <span className="mono" style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--ink-2)", whiteSpace: "nowrap" }}>
                          {remaining}/{pulse.maxPasses} เหลือ
                        </span>
                      </div>

                      <p className="muted" style={{ margin: 0, fontSize: "0.84rem", lineHeight: 1.45 }}>
                        {pulse.description}
                      </p>

                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.4rem", fontSize: "0.78rem", color: "var(--ink-2)" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                          <MapPinIcon />
                          <span>{pulse.district}</span>
                        </span>
                        <span className="mono">
                          {pulse.startsAt}–{pulse.endsAt}
                        </span>
                      </div>

                      {/* Google Rating & Reviews Bar */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.4rem", paddingTop: "0.3rem" }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ padding: "0.24rem 0.55rem", fontSize: "0.76rem" }}
                          onClick={() =>
                            setOpenReviews((prev) => ({ ...prev, [pulse.id]: !prev[pulse.id] }))
                          }
                        >
                          <StarIcon style={{ color: "#d97706" }} />
                          <span className="mono">{(pulse.googleRating ?? 4.8).toFixed(1)}</span>
                          <span>({pulse.googleReviewCount ?? 120} รีวิว Google)</span>
                        </button>

                        {pulse.googleMapsUrl && (
                          <a
                            href={pulse.googleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.76rem", fontWeight: 600, color: "var(--terracotta)" }}
                          >
                            <span>Google Maps</span>
                            <ExternalLinkIcon />
                          </a>
                        )}
                      </div>

                      {showReviews && pulse.googleReviews && (
                        <div className="review-drawer">
                          {pulse.googleReviews.map((rev, idx) => (
                            <div key={idx} style={{ borderBottom: idx === 0 ? "1px solid var(--rule)" : "none", paddingBottom: idx === 0 ? "0.4rem" : 0 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                                <span>{rev.author}</span>
                                <span className="muted" style={{ fontWeight: 500 }}>{rev.relativeTime}</span>
                              </div>
                              <div className="muted" style={{ marginTop: "0.15rem" }}>“{rev.text}”</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pulse-footer">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                      <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--ink)" }}>
                        {pulse.passPerk}
                      </span>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ whiteSpace: "nowrap" }}
                        onClick={() => claimPassFor(pulse.id)}
                        disabled={claimingId === pulse.id || remaining === 0}
                      >
                        <TicketIcon width={13} height={13} />
                        <span>{claimingId === pulse.id ? "กำลังออก..." : "รับ Pass"}</span>
                      </button>
                    </div>

                    {code && (
                      <div className="pass-stamp" style={{ marginTop: 0, padding: "0.5rem 0.65rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                        <span className="mono" style={{ fontWeight: 700, fontSize: "0.92rem" }}>
                          {code}
                        </span>
                        <Link href={`/host?code=${code}`} className="btn btn-jade btn-sm">
                          <span>เช็กอิน Host</span>
                          <ArrowRightIcon />
                        </Link>
                      </div>
                    )}

                    {err && <div className="notice notice-crimson" style={{ marginTop: 0 }}>{err}</div>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
