"use client";

import Link from "next/link";
import { FormEvent, TouchEvent, useEffect, useMemo, useRef, useState } from "react";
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
import { ExplorerAuthModal } from "@/components/ExplorerAuthModal";
import { InstantPassDesk } from "@/components/InstantPassDesk";
import {
  CrowdLevel,
  EnvironmentSnapshot,
  HeroSpotlightItem,
  Pulse,
  TrafficSnapshot,
} from "@/types/domain";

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

const THAI_FILLER_WORDS = [
  "ช่วยแนะนำ",
  "อยากไป",
  "อยากหา",
  "มีอะไร",
  "ที่ไหน",
  "แนะนำ",
  "หน่อย",
  "อยาก",
  "ร้าน",
  "แถว",
  "ย่าน",
  "ครับ",
  "ค่ะ",
];

const CATEGORY_SYNONYMS: Array<{ category: Pulse["category"]; keywords: string[] }> = [
  { category: "cafe", keywords: ["กาแฟ", "คาเฟ่", "มัทฉะ", "ชา", "เครื่องดื่ม", "slow bar"] },
  { category: "art", keywords: ["ศิลปะ", "อาร์ต", "นิทรรศการ", "แกลเลอรี", "ภาพถ่าย", "วาดรูป", "ผ้าทอ"] },
  { category: "workshop", keywords: ["เวิร์กชอป", "ปั้น", "เซรามิก", "คราฟต์", "ทำมือ", "แกะยางลบ"] },
  { category: "music", keywords: ["ดนตรี", "เพลง", "แจ๊ส", "อะคูสติก", "ฟังเพลง", "แผ่นเสียง"] },
  { category: "market", keywords: ["ตลาด", "กาด", "ของกิน", "ชิม", "เดินชิม", "เกษตร"] },
  { category: "nature", keywords: ["ธรรมชาติ", "ป่า", "ดอย", "สวน", "ต้นไม้", "เดินป่า"] },
];

const SETTING_SYNONYMS: Array<{ setting: Pulse["setting"]; keywords: string[] }> = [
  { setting: "indoor", keywords: ["ในร่ม", "หลบฝุ่น", "ห้องแอร์", "แอร์"] },
  { setting: "outdoor", keywords: ["กลางแจ้ง", "รับลม", "outdoor"] },
];

const DISTRICT_ALIASES: Record<string, string> = {
  นิมมาน: "นิมมาน",
  คูเมือง: "คูเมือง",
  สันติธรรม: "สันติธรรม",
  ช้างม่อย: "ช้างม่อย",
  วัดเกต: "วัดเกต",
  สุเทพ: "สุเทพ",
  แม่ริม: "แม่ริม",
  มช: "สุเทพ",
  ท่าแพ: "คูเมือง",
  บ้านข้างวัด: "สุเทพ",
};

function hasKeywordInText(text: string, spaceTokens: string[], kw: string): boolean {
  // Avoid matching short "ชา" inside unrelated words like "ธรรมชาติ"
  if (kw === "ชา") {
    return (
      spaceTokens.includes("ชา") ||
      /(?:^|\s|ชิม|ดื่ม|จิบ|ร้าน|สาย|น้ำ)ชา(?=$|\s|เย็น|ร้อน|เขียว|ไทย|นม|อู่หลง|ดอกไม้|หอม)/.test(text)
    );
  }
  return text.includes(kw);
}

function matchesNaturalQuery(pulse: Pulse, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const haystack = `${pulse.title} ${pulse.description} ${pulse.passPerk} ${pulse.district} ${CATEGORY_TH[pulse.category]} ${pulse.category}`.toLowerCase();
  if (haystack.includes(q)) return true;

  let cleaned = q;
  for (const filler of THAI_FILLER_WORDS) {
    cleaned = cleaned.split(filler).join(" ");
  }
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  if (!cleaned) return true;

  const spaceTokens = cleaned.split(/\s+/).filter(Boolean);
  const matchedTokens: string[] = [...spaceTokens];

  for (const group of CATEGORY_SYNONYMS) {
    for (const kw of group.keywords) {
      if (hasKeywordInText(cleaned, spaceTokens, kw)) {
        matchedTokens.push(kw);
      }
    }
  }
  for (const group of SETTING_SYNONYMS) {
    for (const kw of group.keywords) {
      if (cleaned.includes(kw)) {
        matchedTokens.push(kw);
      }
    }
  }
  for (const alias of Object.keys(DISTRICT_ALIASES)) {
    if (cleaned.includes(alias)) {
      matchedTokens.push(alias);
    }
  }

  const uniqueTokens = Array.from(new Set(matchedTokens));

  return uniqueTokens.some((token) => {
    if (haystack.includes(token)) return true;

    for (const group of CATEGORY_SYNONYMS) {
      if (group.keywords.includes(token)) {
        if (pulse.category === group.category) return true;
        if (
          group.category === "cafe" &&
          (haystack.includes("กาแฟ") || hasKeywordInText(haystack, haystack.split(/\s+/), "ชา"))
        ) {
          return true;
        }
      }
    }

    for (const group of SETTING_SYNONYMS) {
      if (group.keywords.includes(token) && pulse.setting === group.setting) {
        return true;
      }
    }

    const mappedDistrict = DISTRICT_ALIASES[token];
    if (mappedDistrict && pulse.district === mappedDistrict) {
      return true;
    }

    return false;
  });
}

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

const CROWD_META: Record<CrowdLevel, { label: string; pillClass: string }> = {
  low: { label: "โล่ง", pillClass: "pill pill-jade" },
  moderate: { label: "คึกคัก", pillClass: "pill pill-amber" },
  high: { label: "หนาแน่น", pillClass: "pill pill-terracotta" },
};

function getDistrictSpeedKmh(from: Pulse, to: Pulse, traffic?: TrafficSnapshot): number {
  if (!traffic?.districts?.length) return 25;
  const fromSpeed = traffic.districts.find((d) => d.district === from.district)?.currentSpeed;
  const toSpeed = traffic.districts.find((d) => d.district === to.district)?.currentSpeed;
  const speeds = [fromSpeed, toSpeed].filter(
    (s): s is number => typeof s === "number" && Number.isFinite(s) && s > 0
  );
  if (speeds.length === 0) return 25;
  return speeds.reduce((sum, s) => sum + s, 0) / speeds.length;
}

function estimateTripLegMinutes(
  from: Pulse,
  to: Pulse,
  distanceKm: number,
  traffic?: TrafficSnapshot
): number {
  const speed = getDistrictSpeedKmh(from, to, traffic);
  return Math.max(3, Math.round(((distanceKm * 1.35) / speed) * 60));
}

export function ExplorerLedger({
  pulses,
  env,
  traffic,
  spotlights = [],
}: {
  pulses: Pulse[];
  env: EnvironmentSnapshot;
  traffic?: TrafficSnapshot;
  spotlights?: HeroSpotlightItem[];
}) {
  const [vibe, setVibe] = useState<(typeof VIBE_CHIPS)[number]["key"]>("all");
  const [districtFilter, setDistrictFilter] = useState("ทุกย่าน");
  const [timeSlot, setTimeSlot] = useState<(typeof TIME_SLOTS)[number]["key"]>("all");
  const [onlyLowCrowd, setOnlyLowCrowd] = useState(false);
  const [tripHours, setTripHours] = useState<number>(0);
  const [search, setSearch] = useState("");
  const [searchingIntent, setSearchingIntent] = useState(false);

  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [cardPasses, setCardPasses] = useState<Record<string, string>>({});
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  const [openReviews, setOpenReviews] = useState<Record<string, boolean>>({});
  const [activeSlide, setActiveSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [pendingClaimPulseId, setPendingClaimPulseId] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [confirmClaimPulseId, setConfirmClaimPulseId] = useState<string | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active) {
          setIsAuthenticated(Boolean(data.authenticated));
        }
      } catch {
        // Ignore transient error
      }
    }
    void checkAuth();
    const handler = () => {
      void checkAuth();
    };
    window.addEventListener("painaidee-auth-change", handler);
    return () => {
      active = false;
      window.removeEventListener("painaidee-auth-change", handler);
    };
  }, []);

  useEffect(() => {
    if (spotlights.length <= 1 || carouselPaused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % spotlights.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [spotlights.length, carouselPaused]);

  const safeSlideIndex = spotlights.length > 0 ? activeSlide % spotlights.length : 0;
  const currentSpotlight = spotlights[safeSlideIndex] ?? null;

  function stepSlide(delta: number) {
    if (spotlights.length <= 1) return;
    setActiveSlide((prev) => (prev + delta + spotlights.length) % spotlights.length);
  }

  function handleCarouselTouchStart(e: TouchEvent<HTMLDivElement>) {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    setCarouselPaused(true);
  }

  function handleCarouselTouchEnd(e: TouchEvent<HTMLDivElement>) {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    setCarouselPaused(false);
    if (startX === null || spotlights.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== "number") return;
    const deltaX = endX - startX;
    if (deltaX > 44) stepSlide(-1);
    else if (deltaX < -44) stepSlide(1);
  }

  function scrollToPulseCard(pulseId: string) {
    if (typeof document === "undefined") return;
    const target = document.getElementById(`pulse-${pulseId}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  const hasActiveFilters =
    search.trim() !== "" ||
    vibe !== "all" ||
    districtFilter !== "ทุกย่าน" ||
    timeSlot !== "all" ||
    onlyLowCrowd ||
    tripHours !== 0;

  function resetFilters() {
    setSearch("");
    setVibe("all");
    setDistrictFilter("ทุกย่าน");
    setTimeSlot("all");
    setOnlyLowCrowd(false);
    setTripHours(0);
  }

  async function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = search.trim();
    if (!trimmed) return;

    setSearchingIntent(true);
    try {
      const res = await fetch("/api/search/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      if (!res.ok) return;
      const intent = (await res.json()) as {
        district?: string | null;
        vibe?: "cafe" | "art" | "music" | "workshop" | "market" | "nature" | null;
        durationHours?: number | null;
        preferIndoor?: boolean | null;
      };

      let appliedAny = false;

      if (intent.district && DISTRICTS.includes(intent.district)) {
        setDistrictFilter(intent.district);
        appliedAny = true;
      }

      if (intent.vibe) {
        if (intent.vibe === "cafe") setVibe("cafe");
        else if (intent.vibe === "art" || intent.vibe === "workshop") setVibe("art");
        else if (intent.vibe === "music") setVibe("music");
        else if (intent.vibe === "market" || intent.vibe === "nature") setVibe("market");
        appliedAny = true;
      } else if (intent.preferIndoor === true) {
        setVibe("indoor");
        appliedAny = true;
      }

      if (typeof intent.durationHours === "number" && intent.durationHours > 0) {
        const mappedHours = intent.durationHours <= 2 ? 2 : intent.durationHours <= 5 ? 4 : 8;
        setTripHours(mappedHours);
        appliedAny = true;
      }

      // Clear text query only if structured intent was extracted and literal text matching would yield 0 pulses
      if (appliedAny && !pulses.some((p) => matchesNaturalQuery(p, trimmed))) {
        setSearch("");
      }
    } catch {
      // Keep instant local filter active if API fails
    } finally {
      setSearchingIntent(false);
    }
  }

  const filtered = useMemo(() => {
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
        if (!onlyLowCrowd) return true;
        const level =
          p.crowdLevel ??
          traffic?.districts.find((d) => d.district === p.district)?.crowdLevel;
        return level === "low";
      })
      .filter((p) => matchesNaturalQuery(p, search))
      .sort((a, b) => {
        if (env.recommendIndoor && a.setting !== b.setting) {
          return a.setting === "indoor" ? -1 : 1;
        }
        return (b.googleRating ?? 4.7) - (a.googleRating ?? 4.7);
      });
  }, [pulses, vibe, districtFilter, timeSlot, onlyLowCrowd, traffic, search, env.recommendIndoor]);

  // Curate a sequence of nearby Pulses into a Trip based on selected duration
  const plannedTrip = useMemo(() => {
    const config = TRIP_DURATIONS.find((t) => t.hours === tripHours);
    if (!config || config.stops === 0 || filtered.length === 0) return [];

    const pool = [...filtered].sort((a, b) => {
      if (env.recommendIndoor && a.setting !== b.setting) {
        return a.setting === "indoor" ? -1 : 1;
      }
      const aHigh = a.crowdLevel === "high" ? 1 : 0;
      const bHigh = b.crowdLevel === "high" ? 1 : 0;
      if (aHigh !== bHigh) return aHigh - bHigh;
      return toMinutes(a.startsAt) - toMinutes(b.startsAt);
    });

    const chosen: Array<{
      pulse: Pulse;
      distanceFromPrevKm: number;
      travelMinutesFromPrev: number;
    }> = [];
    const first = pool.shift();
    if (!first) return [];
    chosen.push({ pulse: first, distanceFromPrevKm: 0, travelMinutesFromPrev: 0 });

    while (chosen.length < config.stops && pool.length > 0) {
      const last = chosen[chosen.length - 1].pulse;
      pool.sort((a, b) => {
        const scoreA =
          haversineKm(last.lat, last.lng, a.lat, a.lng) + (a.crowdLevel === "high" ? 1.2 : 0);
        const scoreB =
          haversineKm(last.lat, last.lng, b.lat, b.lng) + (b.crowdLevel === "high" ? 1.2 : 0);
        return scoreA - scoreB;
      });
      const next = pool.shift()!;
      const distanceFromPrevKm = haversineKm(last.lat, last.lng, next.lat, next.lng);
      chosen.push({
        pulse: next,
        distanceFromPrevKm,
        travelMinutesFromPrev: estimateTripLegMinutes(last, next, distanceFromPrevKm, traffic),
      });
    }
    return chosen;
  }, [filtered, tripHours, env.recommendIndoor, traffic]);

  const totalTravelMinutes = useMemo(
    () => plannedTrip.reduce((sum, stop) => sum + stop.travelMinutesFromPrev, 0),
    [plannedTrip]
  );
  const sightseeingMinutes = Math.max(0, tripHours * 60 - totalTravelMinutes);
  const sightHours = Math.floor(sightseeingMinutes / 60);
  const sightMins = sightseeingMinutes % 60;

  const tripGoogleMapsUrl = useMemo(() => {
    if (plannedTrip.length === 0) return null;
    const first = plannedTrip[0].pulse;
    if (plannedTrip.length === 1) {
      return first.googleMapsUrl ?? `https://www.google.com/maps/search/?api=1&query=${first.lat},${first.lng}`;
    }
    const last = plannedTrip[plannedTrip.length - 1].pulse;
    const waypoints = plannedTrip
      .slice(1, -1)
      .map((stop) => `${stop.pulse.lat},${stop.pulse.lng}`)
      .join("|");
    return `https://www.google.com/maps/dir/?api=1&origin=${first.lat},${first.lng}&destination=${last.lat},${last.lng}${waypoints ? `&waypoints=${waypoints}` : ""}&travelmode=driving`;
  }, [plannedTrip]);

  function requestClaimPass(pulseId: string) {
    if (!isAuthenticated) {
      setPendingClaimPulseId(pulseId);
      return;
    }
    setConfirmClaimPulseId(pulseId);
  }

  async function claimPassFor(pulseId: string) {
    setClaimingId(pulseId);
    setCardErrors((prev) => ({ ...prev, [pulseId]: "" }));
    try {
      const res = await fetch("/api/passes/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pulseId }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setIsAuthenticated(false);
        setPendingClaimPulseId(pulseId);
        return;
      }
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
    <div className="page-stack">
      {/* Hero Split: Paid Host Spotlight Carousel (or Doi Suthep Fallback) + Instant Pass Desk */}
      <section className="split-hero">
        {currentSpotlight ? (
          <div
            className="hero-banner hero-spotlight-carousel"
            onMouseEnter={() => setCarouselPaused(true)}
            onMouseLeave={() => setCarouselPaused(false)}
            onFocus={() => setCarouselPaused(true)}
            onBlur={() => setCarouselPaused(false)}
            onTouchStart={handleCarouselTouchStart}
            onTouchEnd={handleCarouselTouchEnd}
            aria-label="พิกัดลับแนะนำพิเศษ Hero Spotlight"
          >
            <img
              src={currentSpotlight.pulse.imageUrl || `/images/cat-${currentSpotlight.pulse.category}.jpg`}
              alt={currentSpotlight.pulse.title}
              className="hero-bg-img"
            />
            <div className="hero-scrim hero-spotlight-scrim" aria-hidden="true" />
            <div className="hero-content">
              <div className="hero-spotlight-top">
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.4rem" }}>
                  <span
                    className={
                      currentSpotlight.plan === "city_partner"
                        ? "hero-spotlight-tier-city"
                        : "hero-spotlight-tier-pro"
                    }
                  >
                    {currentSpotlight.plan === "city_partner"
                      ? "Spotlight · City Partner"
                      : "Spotlight · Pro"}
                  </span>
                  <div className="hero-env-pill">
                    <WindIcon width={14} height={14} style={{ color: env.recommendIndoor ? "var(--amber)" : "var(--jade)" }} />
                    <span className="mono">{env.pm25} µg/m³</span>
                    <span>•</span>
                    <span style={{ color: env.recommendIndoor ? "var(--amber)" : "var(--jade)" }}>
                      {env.recommendIndoor ? "ฝุ่นสูง แนะนำในร่ม" : "อากาศดีมาก"}
                    </span>
                  </div>
                  {currentSpotlight.pm25Advisory && (
                    <span className="hero-spotlight-advisory">
                      ฝุ่นสูง · พื้นที่กลางแจ้ง
                    </span>
                  )}
                </div>

                {spotlights.length > 1 && (
                  <div className="hero-spotlight-controls">
                    <span className="mono" style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.9)" }}>
                      {safeSlideIndex + 1}/{spotlights.length}
                    </span>
                    <button
                      type="button"
                      className="hero-nav-btn"
                      onClick={() => stepSlide(-1)}
                      aria-label="สไลด์ก่อนหน้า"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className="hero-nav-btn"
                      onClick={() => stepSlide(1)}
                      aria-label="สไลด์ถัดไป"
                    >
                      ›
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: "grid", gap: "0.45rem" }}>
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.45rem", fontSize: "0.8rem", color: "rgba(255,255,255,0.88)" }}>
                  <span style={{ fontWeight: 700 }}>{currentSpotlight.hostName}</span>
                  <span>•</span>
                  <span>ย่าน{currentSpotlight.pulse.district}</span>
                  <span>•</span>
                  <span>{currentSpotlight.pulse.setting === "indoor" ? "ในร่ม (Indoor)" : "กลางแจ้ง"}</span>
                  <span>•</span>
                  <span className="mono">★ {(currentSpotlight.pulse.googleRating ?? 4.8).toFixed(1)}</span>
                </div>

                <h1 className="hero-title hero-spotlight-title">
                  {currentSpotlight.pulse.title}
                </h1>

                <p style={{ margin: 0, fontSize: "0.9rem", color: "rgba(255,255,255,0.94)", maxWidth: "52ch" }}>
                  สิทธิ์พิเศษ Pass: <strong>{currentSpotlight.pulse.passPerk}</strong>
                </p>
              </div>

              <div className="hero-spotlight-footer">
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.55rem" }}>
                  {cardPasses[currentSpotlight.pulse.id] ? (
                    <Link
                      href={`/host?code=${cardPasses[currentSpotlight.pulse.id]}`}
                      className="btn btn-jade btn-sm"
                    >
                      <span className="mono">{cardPasses[currentSpotlight.pulse.id]}</span>
                      <span>เช็กอิน Host</span>
                      <ArrowRightIcon />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => requestClaimPass(currentSpotlight.pulse.id)}
                      disabled={
                        claimingId === currentSpotlight.pulse.id ||
                        currentSpotlight.pulse.claimedPasses >= currentSpotlight.pulse.maxPasses
                      }
                    >
                      <TicketIcon width={14} height={14} />
                      <span>
                        {claimingId === currentSpotlight.pulse.id ? "กำลังออก Pass..." : "รับ Pass ทันที"}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="hero-secondary-btn"
                    onClick={() => scrollToPulseCard(currentSpotlight.pulse.id)}
                  >
                    ดูพิกัดด้านล่าง
                  </button>
                </div>

                {spotlights.length > 1 && (
                  <div className="hero-dots" role="tablist" aria-label="เลือกพิกัดแนะนำใน Hero">
                    {spotlights.map((item, idx) => (
                      <button
                        key={item.pulse.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === safeSlideIndex}
                        aria-label={`สไลด์ที่ ${idx + 1}: ${item.pulse.title}`}
                        className={`hero-dot ${idx === safeSlideIndex ? "hero-dot-active" : ""}`}
                        onClick={() => setActiveSlide(idx)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {cardErrors[currentSpotlight.pulse.id] && (
                <div className="notice notice-crimson" style={{ marginTop: 0 }}>
                  {cardErrors[currentSpotlight.pulse.id]}
                </div>
              )}
            </div>
          </div>
        ) : (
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
                  ค้นหาพิกัดลับในเชียงใหม่ด้วย LINE OA ไม่ต้องโหลดแอป คำนวณระยะทางใน RAM ไม่เก็บพิกัด GPS (PDPA)
                </p>
              </div>
            </div>
          </div>
        )}

        <InstantPassDesk pulses={pulses} />
      </section>

      <form className="quick-vibe-bar" onSubmit={handleSearchSubmit}>
        <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--terracotta)" }}>
          Quick-Vibe
        </span>
        <SearchIcon width={15} height={15} style={{ color: "var(--ink-3)" }} />
        <input
          type="search"
          className="quick-vibe-input"
          placeholder="พิมพ์ฟีลที่อยากไป เช่น อยากไปร้านกาแฟ, จัดทริป 4 ชม. แถวนิมมาน..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="ค้นหา Quick-Vibe"
        />
        {hasActiveFilters && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={resetFilters}
          >
            ล้างตัวกรอง
          </button>
        )}
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={searchingIntent}
        >
          {searchingIntent ? "กำลังค้น..." : "ค้นหา"}
        </button>
        <button
          type="button"
          className={`chip ${onlyLowCrowd ? "chip-jade-active" : ""}`}
          aria-pressed={onlyLowCrowd}
          onClick={() => setOnlyLowCrowd((prev) => !prev)}
        >
          เลี่ยงคนเยอะ (โล่ง)
        </button>
        <details className="quick-vibe-filter-dd">
          <summary aria-label="เปิดเมนูตัวกรอง" title="เมนูตัวกรอง">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </summary>
          <div className="quick-vibe-filter-panel">
            <div className="quick-vibe-filter-group">
              <span className="quick-vibe-filter-label">ฟีลและพื้นที่</span>
              <div className="chip-row">
                {VIBE_CHIPS.map((v) => (
                  <button key={v.key} type="button" className={`chip ${vibe === v.key ? "chip-ink-active" : ""}`} onClick={() => setVibe(v.key)}>{v.label}</button>
                ))}
              </div>
            </div>
            <div className="quick-vibe-filter-group">
              <span className="quick-vibe-filter-label">ช่วงเวลา</span>
              <div className="chip-row">
                {TIME_SLOTS.map((t) => (
                  <button key={t.key} type="button" className={`chip ${timeSlot === t.key ? "chip-ink-active" : ""}`} onClick={() => setTimeSlot(t.key)}>{t.label}</button>
                ))}
              </div>
            </div>
          </div>
        </details>
      </form>

      {/* Surface District & Trip Planner Controls directly on / */}
      <div className="explorer-toolbar" aria-label="ตัวกรองย่าน และจัดทริปอัตโนมัติ">
        <div className="explorer-toolbar-row">
          <div className="explorer-toolbar-group">
            <span className="explorer-toolbar-label">ย่านเชียงใหม่</span>
            <div className="chip-row">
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
          </div>
        </div>

        <div className="explorer-toolbar-row">
          <div className="explorer-toolbar-group">
            <span className="explorer-toolbar-label">จัดทริปอัตโนมัติ</span>
            <div className="chip-row">
              {TRIP_DURATIONS.filter((td) => td.hours > 0).map((td) => (
                <button
                  key={td.hours}
                  type="button"
                  className={`chip ${tripHours === td.hours ? "chip-active" : ""}`}
                  onClick={() => setTripHours(tripHours === td.hours ? 0 : td.hours)}
                >
                  {td.hours} ชม.
                </button>
              ))}
              {tripHours > 0 && (
                <button
                  type="button"
                  className="chip"
                  onClick={() => setTripHours(0)}
                >
                  ปิดโหมดทริป
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recommended Trip Itinerary Panel */}
      {tripHours > 0 && plannedTrip.length > 0 && (
        <section className="trip-panel" aria-label="แผนการเที่ยวแบบเป็นทริป">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.65rem" }}>
            <div style={{ display: "grid", gap: "0.25rem" }}>
              <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <RouteIcon style={{ color: "var(--terracotta)" }} />
                <span>
                  ทริปแนะนำ {tripHours} ชม. ({plannedTrip.length} จุดใกล้กันในเชียงใหม่)
                </span>
              </h2>
              <div className="muted mono" style={{ fontSize: "0.78rem" }}>
                งบทริป {tripHours} ชม. • เดินทางรวม ~{totalTravelMinutes} นาที • เวลาเที่ยวจริง {sightHours} ชม. {sightMins} นาที
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <span className="pill pill-jade">
                {env.recommendIndoor ? "คัดในร่มหลบฝุ่น PM2.5 และเลี่ยงหนาแน่น" : "เรียงตามระยะใกล้สุดและเลี่ยงหนาแน่น"}
              </span>
              {tripGoogleMapsUrl && (
                <a
                  href={tripGoogleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  <span>เปิดเส้นทางทริปใน Google Maps</span>
                  <ExternalLinkIcon />
                </a>
              )}
            </div>
          </div>

          <div className="trip-stops">
            {plannedTrip.map(({ pulse, distanceFromPrevKm, travelMinutesFromPrev }, idx) => {
              const code = cardPasses[pulse.id];
              const stopCrowdLevel =
                pulse.crowdLevel ??
                traffic?.districts.find((d) => d.district === pulse.district)?.crowdLevel;
              const stopCrowdMeta = stopCrowdLevel ? CROWD_META[stopCrowdLevel] : null;
              return (
                <div key={pulse.id} className="trip-stop">
                  <div style={{ display: "grid", gap: "0.3rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <span className="pill pill-terracotta mono">จุดที่ {idx + 1}</span>
                        {stopCrowdMeta && (
                          <span className={stopCrowdMeta.pillClass}>{stopCrowdMeta.label}</span>
                        )}
                      </div>
                      <span className="mono muted" style={{ fontSize: "0.75rem" }}>
                        {pulse.startsAt}–{pulse.endsAt}
                        {idx > 0 ? ` • +${distanceFromPrevKm} กม. • ~${travelMinutesFromPrev} นาที` : ""}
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
                        onClick={() => requestClaimPass(pulse.id)}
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
          <div className="sheet sheet-pad muted" style={{ textAlign: "center", display: "grid", gap: "0.75rem", justifyItems: "center" }}>
            <span>ไม่พบพิกัดลับที่ตรงกับเงื่อนไขเวลา ย่าน หรือคำค้นหา ลองปรับตัวกรองด้านบน</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>
              ล้างตัวกรอง
            </button>
          </div>
        ) : (
          <div className="pulse-grid">
            {filtered.map((pulse) => {
              const remaining = Math.max(0, pulse.maxPasses - pulse.claimedPasses);
              const code = cardPasses[pulse.id];
              const err = cardErrors[pulse.id];
              const showReviews = Boolean(openReviews[pulse.id]);
              const crowdLevel =
                pulse.crowdLevel ??
                traffic?.districts.find((d) => d.district === pulse.district)?.crowdLevel;
              const crowdMeta = crowdLevel ? CROWD_META[crowdLevel] : null;

              return (
                <article key={pulse.id} id={`pulse-${pulse.id}`} className="pulse-card">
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

                      {crowdMeta && (
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.4rem", flexWrap: "wrap" }}>
                          <span className="muted" style={{ fontSize: "0.74rem" }}>
                            คาดการณ์บรรยากาศย่าน
                          </span>
                          <span
                            className={crowdMeta.pillClass}
                            title="คาดการณ์ความหนาแน่นจากสภาพจราจร ช่วงเวลา และยอด Pass"
                          >
                            {crowdMeta.label}
                          </span>
                        </div>
                      )}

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
                        onClick={() => requestClaimPass(pulse.id)}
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

      {(() => {
        const confirmPulse = confirmClaimPulseId
          ? pulses.find((p) => p.id === confirmClaimPulseId)
          : null;
        if (!confirmPulse) return null;
        return (
          <div
            className="auth-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => setConfirmClaimPulseId(null)}
          >
            <div className="auth-modal-card sheet sheet-pad" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                <h3 className="section-title">ยืนยันการรับสิทธิ์ Pass</h3>
                <span className="pill pill-jade">1 สิทธิ์ / พิกัดลับ</span>
              </div>

              <div className="sheet sheet-pad" style={{ background: "var(--bg)", display: "grid", gap: "0.35rem", fontSize: "0.85rem" }}>
                <div><strong>สถานที่:</strong> {confirmPulse.title}</div>
                <div><strong>ย่าน:</strong> {confirmPulse.district} · {confirmPulse.startsAt}–{confirmPulse.endsAt}</div>
                <div><strong>สิทธิพิเศษ:</strong> {confirmPulse.passPerk}</div>
              </div>

              <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--ink-2)" }}>
                ต้องการใช้สิทธิ์รับ Pass ของพิกัดลับนี้ใช่หรือไม่? (จำกัด 1 สิทธิ์ต่อพิกัดลับ สูงสุด 5 Pass ต่อชั่วโมง และมีอายุใช้งาน 4 ชั่วโมง)
              </p>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setConfirmClaimPulseId(null)}
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const targetId = confirmPulse.id;
                    setConfirmClaimPulseId(null);
                    void claimPassFor(targetId);
                  }}
                >
                  ยืนยันรับ Pass
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <ExplorerAuthModal
        open={pendingClaimPulseId !== null}
        pulseTitle={pulses.find((p) => p.id === pendingClaimPulseId)?.title}
        onClose={() => setPendingClaimPulseId(null)}
        onSuccess={() => {
          setIsAuthenticated(true);
          const targetId = pendingClaimPulseId;
          setPendingClaimPulseId(null);
          if (targetId) {
            void claimPassFor(targetId);
          }
        }}
      />
    </div>
  );
}
