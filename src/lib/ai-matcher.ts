import { GoogleGenAI } from "@google/genai";
import { computeDistanceKm } from "@/lib/security";
import { DistrictPm25, EnvironmentSnapshot, Pulse, RankedPulse } from "@/types/domain";

export interface ExplorerIntent {
  district?: string;
  vibe?: "cafe" | "art" | "music" | "workshop" | "market" | "nature";
  durationHours?: number;
  preferIndoor?: boolean;
  rawQuery: string;
}

interface RankInput {
  lat: number;
  lng: number;
  env: EnvironmentSnapshot;
  query?: string;
  pulses: Pulse[];
  hostPlans?: Record<string, string>;
}

interface RankResult {
  ranked: RankedPulse[];
  usedLlm: boolean;
  provider: "groq" | "gemini" | "deterministic";
  estimatedTokens: number;
}

export interface LineTripInput {
  lat: number;
  lng: number;
  env: EnvironmentSnapshot;
  durationHours: number;
  pulses: Pulse[];
  hostPlans?: Record<string, string>;
  query?: string;
}

export interface LineTripStop {
  stopNumber: number;
  pulse: Pulse;
  distanceFromStartKm: number;
  distanceFromPrevKm: number;
  timeSlot: string;
  districtPm25: number;
  reasonTh: string;
  featured: boolean;
}

export interface LineTripResult {
  durationHours: number;
  stops: LineTripStop[];
  totalDistanceKm: number;
  summaryTh: string;
  usedLlm: boolean;
  provider: "groq" | "deterministic";
  estimatedTokens: number;
}

const DISTRICT_ALIASES: Array<{ district: string; keywords: string[] }> = [
  { district: "นิมมาน", keywords: ["นิมมาน", "nimman", "one nimman"] },
  { district: "คูเมือง", keywords: ["คูเมือง", "ท่าแพ", "สามกษัตริย์", "old city", "thaphae"] },
  { district: "สันติธรรม", keywords: ["สันติธรรม", "santitham"] },
  { district: "ช้างม่อย", keywords: ["ช้างม่อย", "จริงใจ", "chang moi", "jingjai"] },
  { district: "วัดเกต", keywords: ["วัดเกต", "แม่น้ำปิง", "wat ket", "ping river"] },
  { district: "สุเทพ", keywords: ["สุเทพ", "มช", "บ้านข้างวัด", "อ่างแก้ว", "ผาลาด", "suthep", "cmu"] },
  { district: "แม่ริม", keywords: ["แม่ริม", "mae rim", "maerim"] },
];

const VIBE_ALIASES: Array<{ vibe: NonNullable<ExplorerIntent["vibe"]>; keywords: string[] }> = [
  { vibe: "cafe", keywords: ["คาเฟ่", "กาแฟ", "มัทฉะ", "ชา", "นั่งทำงาน", "cafe", "coffee", "tea", "matcha"] },
  { vibe: "art", keywords: ["อาร์ต", "ศิลปะ", "แกลเลอรี", "นิทรรศการ", "วาดรูป", "ภาพถ่าย", "art", "gallery", "zine"] },
  { vibe: "workshop", keywords: ["เวิร์กชอป", "คราฟต์", "ปั้น", "เซรามิก", "ทำมือ", "workshop", "craft"] },
  { vibe: "music", keywords: ["ดนตรี", "เพลง", "แจ๊ส", "แผ่นเสียง", "อะคูสติก", "music", "jazz", "vinyl", "live"] },
  { vibe: "market", keywords: ["ตลาด", "กาด", "ของกิน", "เดินชิม", "market", "street food"] },
  { vibe: "nature", keywords: ["ธรรมชาติ", "เดินป่า", "สวน", "ต้นไม้", "ฟาร์ม", "nature", "trail", "park"] },
];

const VALID_VIBES = new Set<NonNullable<ExplorerIntent["vibe"]>>([
  "cafe",
  "art",
  "music",
  "workshop",
  "market",
  "nature",
]);

const VALID_DISTRICTS = new Set(DISTRICT_ALIASES.map((d) => d.district));

export function getDistrictEnvironment(
  district: string,
  env: EnvironmentSnapshot
): { pm25: number; recommendIndoor: boolean; matched?: DistrictPm25 } {
  const matched = env.districts?.find((d) => d.district === district);
  if (matched) {
    return {
      pm25: matched.pm25,
      recommendIndoor: matched.recommendIndoor,
      matched,
    };
  }
  return {
    pm25: env.pm25,
    recommendIndoor: env.recommendIndoor,
  };
}

function getFeaturedHostBoost(
  hostId: string,
  setting: Pulse["setting"],
  districtPm25: number,
  hostPlans?: Record<string, string>
): number {
  const plan = hostPlans?.[hostId];
  if (!plan) return 0;
  // Ethical guard: featured boost NEVER overrides PM2.5 indoor safety when PM2.5 > 37.5
  if (districtPm25 > 37.5 && setting === "outdoor") {
    return 0;
  }
  if (plan === "city_partner") return 3;
  if (plan === "pro") return 2;
  return 0;
}

function parseExplorerIntentDeterministic(text: string): ExplorerIntent {
  const normalized = text.trim().toLowerCase();
  const intent: ExplorerIntent = { rawQuery: text.trim() };

  for (const item of DISTRICT_ALIASES) {
    if (item.keywords.some((kw) => normalized.includes(kw))) {
      intent.district = item.district;
      break;
    }
  }

  for (const item of VIBE_ALIASES) {
    if (item.keywords.some((kw) => normalized.includes(kw))) {
      intent.vibe = item.vibe;
      break;
    }
  }

  const durationMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:ชม\.?|ชั่วโมง|hr|hrs|hour|hours)/i);
  if (durationMatch) {
    const parsedHours = Number(durationMatch[1]);
    if (Number.isFinite(parsedHours) && parsedHours > 0) {
      intent.durationHours = Math.min(8, Math.max(1, Math.round(parsedHours)));
    }
  } else if (normalized.includes("ครึ่งวัน")) {
    intent.durationHours = 4;
  } else if (
    normalized.includes("จัดทริป") ||
    normalized.includes("แพลนเที่ยว") ||
    normalized.includes("วางแผนเที่ยว") ||
    normalized.includes("trip")
  ) {
    intent.durationHours = 4;
  }

  if (
    normalized.includes("ในร่ม") ||
    normalized.includes("หลบฝุ่น") ||
    normalized.includes("ห้องแอร์") ||
    normalized.includes("ฝุ่น") ||
    normalized.includes("pm2.5") ||
    normalized.includes("pm 2.5") ||
    normalized.includes("indoor")
  ) {
    intent.preferIndoor = true;
  } else if (normalized.includes("กลางแจ้ง") || normalized.includes("outdoor")) {
    intent.preferIndoor = false;
  }

  return intent;
}

/**
 * Parses natural Thai/English Explorer messages into structured intent.
 * Runs a fast deterministic extractor first, then optionally enriches missing fields
 * via Groq Free Tier (llama-3.1-8b-instant) with a strict 2s timeout.
 */
export async function parseExplorerIntent(text: string): Promise<ExplorerIntent> {
  const deterministic = parseExplorerIntentDeterministic(text);
  const trimmed = text.trim();

  const groqKey = process.env.GROQ_API_KEY?.trim();
  const needsEnrichment =
    trimmed.length >= 8 &&
    (!deterministic.district ||
      !deterministic.vibe ||
      deterministic.durationHours === undefined ||
      deterministic.preferIndoor === undefined);

  if (!groqKey || !needsEnrichment) {
    return deterministic;
  }

  try {
    const prompt = [
      `Extract Chiang Mai local discovery intent from this Thai/English message.`,
      `Return ONLY raw JSON with optional keys: {"district":string|null,"vibe":"cafe"|"art"|"music"|"workshop"|"market"|"nature"|null,"durationHours":number|null,"preferIndoor":boolean|null}.`,
      `Valid districts: นิมมาน, คูเมือง, สันติธรรม, ช้างม่อย, วัดเกต, สุเทพ, แม่ริม.`,
      `Message: "${trimmed}"`,
    ].join("\n");

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        temperature: 0,
        max_tokens: 120,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(2000),
    });

    if (!res.ok) return deterministic;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content ?? "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return deterministic;

    const parsed = JSON.parse(jsonMatch[0]) as {
      district?: string | null;
      vibe?: string | null;
      durationHours?: number | null;
      preferIndoor?: boolean | null;
    };

    return {
      rawQuery: trimmed,
      district:
        deterministic.district ??
        (parsed.district && VALID_DISTRICTS.has(parsed.district) ? parsed.district : undefined),
      vibe:
        deterministic.vibe ??
        (parsed.vibe && VALID_VIBES.has(parsed.vibe as NonNullable<ExplorerIntent["vibe"]>)
          ? (parsed.vibe as NonNullable<ExplorerIntent["vibe"]>)
          : undefined),
      durationHours:
        deterministic.durationHours ??
        (typeof parsed.durationHours === "number" && parsed.durationHours > 0
          ? Math.min(8, Math.max(1, Math.round(parsed.durationHours)))
          : undefined),
      preferIndoor:
        deterministic.preferIndoor !== undefined
          ? deterministic.preferIndoor
          : typeof parsed.preferIndoor === "boolean"
            ? parsed.preferIndoor
            : undefined,
    };
  } catch {
    return deterministic;
  }
}

function buildFallbackReason(pulse: Pulse, distanceKm: number, env: EnvironmentSnapshot): string {
  const districtEnv = getDistrictEnvironment(pulse.district, env);
  if (districtEnv.recommendIndoor && pulse.setting === "indoor") {
    return `ห่าง ${distanceKm} กม. ย่าน${pulse.district} พื้นที่ในร่มช่วยหลบฝุ่น (PM2.5 ${districtEnv.pm25} µg/m³)`;
  }
  if (!districtEnv.recommendIndoor && pulse.setting === "outdoor") {
    return `ห่าง ${distanceKm} กม. ย่าน${pulse.district} อากาศดี (PM2.5 ${districtEnv.pm25} µg/m³) เหมาะเดินกลางแจ้ง`;
  }
  return `ห่าง ${distanceKm} กม. ย่าน${pulse.district} (PM2.5 ${districtEnv.pm25} µg/m³) · ${pulse.passPerk}`;
}

function parseLlmTop3(
  rawText: string,
  candidates: Array<{ pulse: Pulse; distanceKm: number }>,
  env: EnvironmentSnapshot
): RankedPulse[] {
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) return [];

  const parsed = JSON.parse(jsonMatch[0]) as Array<{ pulseId?: string; reasonTh?: string }>;
  const candidateMap = new Map(candidates.map((c) => [c.pulse.id, c]));
  const result: RankedPulse[] = [];

  for (const item of parsed) {
    if (!item.pulseId) continue;
    const found = candidateMap.get(item.pulseId);
    if (!found || result.some((r) => r.pulse.id === found.pulse.id)) continue;
    result.push({
      pulse: found.pulse,
      distanceKm: found.distanceKm,
      reasonTh: item.reasonTh?.trim() || buildFallbackReason(found.pulse, found.distanceKm, env),
    });
    if (result.length === 3) break;
  }

  return result;
}

function scorePulseCandidate(params: {
  pulse: Pulse;
  distanceKm: number;
  env: EnvironmentSnapshot;
  normalizedQuery: string;
  intent: ExplorerIntent;
  hostPlans?: Record<string, string>;
}): number {
  const { pulse, distanceKm, env, normalizedQuery, intent, hostPlans } = params;
  const districtEnv = getDistrictEnvironment(pulse.district, env);

  let score = Math.max(0, 10 - distanceKm);

  // Per-district PM2.5 indoor safety weighting
  if (districtEnv.recommendIndoor) {
    score += pulse.setting === "indoor" ? 6 : -4;
  } else if (pulse.setting === "outdoor") {
    score += 1.5;
  }

  // Ethical Featured Host boost (never overrides PM2.5 > 37.5 indoor safety)
  score += getFeaturedHostBoost(pulse.hostId, pulse.setting, districtEnv.pm25, hostPlans);

  // Intent and keyword matching
  if (intent.district && pulse.district === intent.district) score += 4.5;
  if (intent.vibe && pulse.category === intent.vibe) score += 5;
  if (intent.preferIndoor === true && pulse.setting === "indoor") score += 5;
  if (intent.preferIndoor === false && pulse.setting === "outdoor") score += 4;

  if (normalizedQuery) {
    const haystack =
      `${pulse.title} ${pulse.description} ${pulse.category} ${pulse.district} ${pulse.setting}`.toLowerCase();
    if (haystack.includes(normalizedQuery)) score += 5;
  }

  return score;
}

/**
 * Context-Aware AI Matcher:
 * 1) Computes distances strictly in RAM (never stores Explorer GPS).
 * 2) Uses Per-District PM2.5 + ethical Featured Host boost in deterministic pre-filter.
 * 3) Tries Groq Free Tier (llama-3.1-8b-instant, 0 THB) -> Gemini Flash-Lite -> Deterministic fallback.
 */
export async function rankPulses({
  lat,
  lng,
  env,
  query,
  pulses,
  hostPlans,
}: RankInput): Promise<RankResult> {
  const normalizedQuery = query?.trim().toLowerCase() ?? "";
  const intent = parseExplorerIntentDeterministic(query ?? "");

  const candidates = pulses
    .filter((p) => p.claimedPasses < p.maxPasses)
    .map((pulse) => {
      const distanceKm = Math.round(computeDistanceKm(lat, lng, pulse.lat, pulse.lng) * 10) / 10;
      const districtEnv = getDistrictEnvironment(pulse.district, env);
      const score = scorePulseCandidate({
        pulse,
        distanceKm,
        env,
        normalizedQuery,
        intent,
        hostPlans,
      });

      return { pulse, distanceKm, districtPm25: districtEnv.pm25, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  if (candidates.length === 0) {
    return { ranked: [], usedLlm: false, provider: "deterministic", estimatedTokens: 0 };
  }

  const deterministicTop3: RankedPulse[] = candidates.slice(0, 3).map((c) => ({
    pulse: c.pulse,
    distanceKm: c.distanceKm,
    reasonTh: buildFallbackReason(c.pulse, c.distanceKm, env),
  }));

  const compact = candidates.map((c) => ({
    id: c.pulse.id,
    title: c.pulse.title,
    category: c.pulse.category,
    setting: c.pulse.setting,
    district: c.pulse.district,
    districtPm25: c.districtPm25,
    distanceKm: c.distanceKm,
    passPerk: c.pulse.passPerk,
  }));

  const prompt = [
    `You are Painaidee_CNX editorial local guide for Chiang Mai.`,
    `City average PM2.5: ${env.pm25} µg/m³. Prioritize each candidate's districtPm25 and indoor safety if districtPm25 > 37.5.`,
    normalizedQuery ? `Explorer query: "${query}".` : `Explorer shared live location.`,
    `Pick the best 3 Pulses from these candidates and write 1 crisp, natural Thai sentence (<= 85 chars, NO emojis) explaining why each fits right now (mention distance, district, or PM2.5/setting).`,
    `Return ONLY a raw JSON array: [{"pulseId":"...","reasonTh":"..."}]`,
    `Candidates: ${JSON.stringify(compact)}`,
  ].join("\n");

  // 1) Try Groq Free Tier first (0 THB, ~0.3s)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    try {
      const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          temperature: 0.3,
          max_tokens: 350,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: AbortSignal.timeout(3500),
      });

      if (groqRes.ok) {
        const data = (await groqRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content ?? "";
        const groqRanked = parseLlmTop3(content, candidates, env);
        if (groqRanked.length > 0) {
          return {
            ranked: groqRanked,
            usedLlm: true,
            provider: "groq",
            estimatedTokens: 320,
          };
        }
      }
    } catch {
      // Fall through to Gemini / deterministic
    }
  }

  // 2) Fallback to Gemini Flash-Lite if configured
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Gemini timeout")), 3500)
      );

      const response = await Promise.race([
        ai.models.generateContent({
          model: "gemini-2.5-flash-lite",
          contents: prompt,
        }),
        timeoutPromise,
      ]);

      const geminiRanked = parseLlmTop3(response.text?.trim() ?? "", candidates, env);
      if (geminiRanked.length > 0) {
        return {
          ranked: geminiRanked,
          usedLlm: true,
          provider: "gemini",
          estimatedTokens: 320,
        };
      }
    } catch {
      // Fall through to deterministic
    }
  }

  return {
    ranked: deterministicTop3,
    usedLlm: false,
    provider: "deterministic",
    estimatedTokens: 0,
  };
}

function formatClock(totalMinutes: number): string {
  const wrapped = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hh = Math.floor(wrapped / 60)
    .toString()
    .padStart(2, "0");
  const mm = (wrapped % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

function getBangkokStartMinutes(): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Bangkok",
    }).formatToParts(new Date());
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "13");
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
    const rounded = Math.ceil((hour * 60 + minute) / 30) * 30;
    return Math.min(18 * 60, Math.max(10 * 60, rounded));
  } catch {
    return 13 * 60;
  }
}

/**
 * Curates a time-boxed 2-stop (2h) or 3-stop (4h) Chiang Mai Trip in RAM.
 * Chains nearby Pulses with category diversity, per-district PM2.5 safety,
 * ethical host boosts, and optional Groq 1-sentence Thai reasons.
 */
export async function buildLineTrip({
  lat,
  lng,
  env,
  durationHours,
  pulses,
  hostPlans,
  query,
}: LineTripInput): Promise<LineTripResult> {
  const normalizedDuration = durationHours <= 2 ? 2 : 4;
  const targetStops = normalizedDuration <= 2 ? 2 : 3;
  const available = pulses.filter((p) => p.claimedPasses < p.maxPasses);

  if (available.length === 0) {
    return {
      durationHours: normalizedDuration,
      stops: [],
      totalDistanceKm: 0,
      summaryTh: "ยังไม่พบกิจกรรมที่เปิดรับ Pass สำหรับจัดทริปในตอนนี้",
      usedLlm: false,
      provider: "deterministic",
      estimatedTokens: 0,
    };
  }

  const normalizedQuery = query?.trim().toLowerCase() ?? "";
  const intent = parseExplorerIntentDeterministic(query ?? "");

  const picked: Array<{
    pulse: Pulse;
    distanceFromStartKm: number;
    distanceFromPrevKm: number;
    districtPm25: number;
    featured: boolean;
  }> = [];

  const usedIds = new Set<string>();
  const usedCategories = new Set<Pulse["category"]>();
  let anchorLat = lat;
  let anchorLng = lng;

  for (let i = 0; i < targetStops; i++) {
    const remaining = available.filter((p) => !usedIds.has(p.id));
    if (remaining.length === 0) break;

    const scored = remaining
      .map((pulse) => {
        const distPrev = Math.round(computeDistanceKm(anchorLat, anchorLng, pulse.lat, pulse.lng) * 10) / 10;
        const distStart = Math.round(computeDistanceKm(lat, lng, pulse.lat, pulse.lng) * 10) / 10;
        const districtEnv = getDistrictEnvironment(pulse.district, env);

        let score = scorePulseCandidate({
          pulse,
          distanceKm: distPrev,
          env,
          normalizedQuery,
          intent,
          hostPlans,
        });

        // Encourage varied stops across a Trip
        if (!usedCategories.has(pulse.category)) {
          score += 2.5;
        }

        const plan = hostPlans?.[pulse.hostId];
        const featured = plan === "pro" || plan === "city_partner";

        return {
          pulse,
          distanceFromStartKm: distStart,
          distanceFromPrevKm: distPrev,
          districtPm25: districtEnv.pm25,
          featured,
          score,
        };
      })
      .sort((a, b) => b.score - a.score);

    const best = scored[0];
    picked.push(best);
    usedIds.add(best.pulse.id);
    usedCategories.add(best.pulse.category);
    anchorLat = best.pulse.lat;
    anchorLng = best.pulse.lng;
  }

  const startMinutes = getBangkokStartMinutes();
  const minutesPerStop = Math.floor((normalizedDuration * 60) / picked.length);

  const stops: LineTripStop[] = picked.map((item, idx) => {
    const slotStart = startMinutes + idx * minutesPerStop;
    const slotEnd = slotStart + minutesPerStop;
    const hopNote =
      idx === 0
        ? `เริ่มจุดแรกห่าง ${item.distanceFromStartKm} กม.`
        : `ต่อจากจุดก่อนหน้าเพียง ${item.distanceFromPrevKm} กม.`;

    const airNote =
      item.districtPm25 > 37.5 && item.pulse.setting === "indoor"
        ? `พื้นที่ในร่มหลบฝุ่น (PM2.5 ${item.districtPm25})`
        : `ย่าน${item.pulse.district} (PM2.5 ${item.districtPm25})`;

    return {
      stopNumber: idx + 1,
      pulse: item.pulse,
      distanceFromStartKm: item.distanceFromStartKm,
      distanceFromPrevKm: item.distanceFromPrevKm,
      timeSlot: `${formatClock(slotStart)}–${formatClock(slotEnd)}`,
      districtPm25: item.districtPm25,
      reasonTh: `${hopNote} · ${airNote}`,
      featured: item.featured,
    };
  });

  const totalDistanceKm =
    Math.round(stops.reduce((sum, s) => sum + s.distanceFromPrevKm, 0) * 10) / 10;

  let usedLlm = false;
  let provider: "groq" | "deterministic" = "deterministic";
  let estimatedTokens = 0;

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey && stops.length > 0) {
    try {
      const compactStops = stops.map((s) => ({
        stopNumber: s.stopNumber,
        pulseId: s.pulse.id,
        title: s.pulse.title,
        district: s.pulse.district,
        setting: s.pulse.setting,
        districtPm25: s.districtPm25,
        distanceFromPrevKm: s.distanceFromPrevKm,
        timeSlot: s.timeSlot,
      }));

      const prompt = [
        `You are Painaidee_CNX editorial trip curator in Chiang Mai.`,
        `For this ${normalizedDuration}-hour Trip, write 1 crisp Thai sentence (<= 80 chars, NO emojis) per stop explaining why it flows well at that time and PM2.5.`,
        `Return ONLY raw JSON array: [{"pulseId":"...","reasonTh":"..."}]`,
        `Stops: ${JSON.stringify(compactStops)}`,
      ].join("\n");

      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          temperature: 0.3,
          max_tokens: 260,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: AbortSignal.timeout(2500),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content ?? "";
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as Array<{ pulseId?: string; reasonTh?: string }>;
          const reasonMap = new Map(
            parsed
              .filter((r) => r.pulseId && r.reasonTh)
              .map((r) => [r.pulseId as string, (r.reasonTh as string).trim()])
          );
          let applied = 0;
          for (const stop of stops) {
            const aiReason = reasonMap.get(stop.pulse.id);
            if (aiReason) {
              stop.reasonTh = aiReason;
              applied++;
            }
          }
          if (applied > 0) {
            usedLlm = true;
            provider = "groq";
            estimatedTokens = 240;
          }
        }
      }
    } catch {
      // Keep deterministic stop reasons
    }
  }

  const districtsSummary = Array.from(new Set(stops.map((s) => s.pulse.district))).join(" → ");
  const summaryTh = `ทริป ${normalizedDuration} ชม. (${stops.length} จุด · ${districtsSummary}) รวมระยะทาง ${totalDistanceKm} กม.`;

  return {
    durationHours: normalizedDuration,
    stops,
    totalDistanceKm,
    summaryTh,
    usedLlm,
    provider,
    estimatedTokens,
  };
}
