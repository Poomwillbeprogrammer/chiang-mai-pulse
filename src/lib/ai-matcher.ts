import { GoogleGenAI } from "@google/genai";
import { computeDistanceKm } from "@/lib/security";
import { EnvironmentSnapshot, Pulse, RankedPulse } from "@/types/domain";

interface RankInput {
  lat: number;
  lng: number;
  env: EnvironmentSnapshot;
  query?: string;
  pulses: Pulse[];
}

interface RankResult {
  ranked: RankedPulse[];
  usedLlm: boolean;
  provider: "groq" | "gemini" | "deterministic";
  estimatedTokens: number;
}

function buildFallbackReason(pulse: Pulse, distanceKm: number, env: EnvironmentSnapshot): string {
  if (env.recommendIndoor && pulse.setting === "indoor") {
    return `ห่างเพียง ${distanceKm} กม. • พื้นที่ในร่มช่วยหลบฝุ่น PM2.5 (${env.pm25} µg/m³) ได้ดี`;
  }
  if (!env.recommendIndoor && pulse.setting === "outdoor") {
    return `ห่าง ${distanceKm} กม. • วันนี้อากาศเชียงใหม่ดี (${env.pm25} µg/m³) เหมาะเดินชิลล์กลางแจ้ง`;
  }
  return `ห่าง ${distanceKm} กม. ย่าน${pulse.district} • ${pulse.passPerk}`;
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

/**
 * Context-Aware AI Matcher:
 * 1) Computes distances strictly in RAM (never stores Explorer GPS).
 * 2) Deterministic pre-filter picks Top 6 candidates at 0 THB.
 * 3) Tries Groq Free Tier (llama-3.1-8b-instant, 0 THB) -> Gemini Flash-Lite -> Deterministic fallback.
 */
export async function rankPulses({
  lat,
  lng,
  env,
  query,
  pulses,
}: RankInput): Promise<RankResult> {
  const normalizedQuery = query?.trim().toLowerCase() ?? "";

  const candidates = pulses
    .filter((p) => p.claimedPasses < p.maxPasses)
    .map((pulse) => {
      const distanceKm = Math.round(computeDistanceKm(lat, lng, pulse.lat, pulse.lng) * 10) / 10;
      let score = Math.max(0, 10 - distanceKm);

      if (env.recommendIndoor) {
        score += pulse.setting === "indoor" ? 6 : -4;
      } else if (pulse.setting === "outdoor") {
        score += 1.5;
      }

      if (normalizedQuery) {
        const haystack = `${pulse.title} ${pulse.description} ${pulse.category} ${pulse.district} ${pulse.setting}`.toLowerCase();
        if (haystack.includes(normalizedQuery)) score += 5;
        if (normalizedQuery.includes("ในร่ม") && pulse.setting === "indoor") score += 5;
        if (normalizedQuery.includes("กลางแจ้ง") && pulse.setting === "outdoor") score += 5;
        if ((normalizedQuery.includes("กาแฟ") || normalizedQuery.includes("คาเฟ่")) && pulse.category === "cafe") score += 5;
        if ((normalizedQuery.includes("อาร์ต") || normalizedQuery.includes("ศิลปะ")) && pulse.category === "art") score += 5;
        if (normalizedQuery.includes("ดนตรี") && pulse.category === "music") score += 5;
        if (normalizedQuery.includes("เวิร์กชอป") && pulse.category === "workshop") score += 5;
      }

      return { pulse, distanceKm, score };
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
    distanceKm: c.distanceKm,
    passPerk: c.pulse.passPerk,
  }));

  const prompt = [
    `You are Painaidee_CNX AI Matcher.`,
    `Current Chiang Mai PM2.5: ${env.pm25} µg/m³ (recommendIndoor=${env.recommendIndoor}).`,
    normalizedQuery ? `Explorer query/mood: "${query}".` : `Explorer shared live location.`,
    `Pick the best 3 Pulses from these candidates and write 1 short, friendly Thai sentence (<= 90 chars) explaining why each fits right now (mention distance or PM2.5/setting).`,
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
