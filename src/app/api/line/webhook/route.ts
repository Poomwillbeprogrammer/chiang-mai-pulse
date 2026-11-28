import { NextRequest, NextResponse } from "next/server";
import { buildLineTrip, parseExplorerIntent, rankPulses } from "@/lib/ai-matcher";
import { getChiangMaiEnvironment } from "@/lib/environment";
import {
  buildLocationQuickReply,
  buildPassConfirmationFlex,
  buildPulseCarouselFlex,
  buildTripCarouselFlex,
} from "@/lib/line-flex";
import {
  checkRateLimit,
  computeDistanceKm,
  hashExplorerId,
  verifyLineSignature,
} from "@/lib/security";
import { issuePass, listHosts, listPulses, logTelemetry } from "@/lib/store";
import { getChiangMaiTraffic } from "@/lib/traffic";
import { DistrictPm25, EnvironmentSnapshot } from "@/types/domain";

const OLD_CITY_LAT = 18.7883;
const OLD_CITY_LNG = 98.9853;
const MOOD_KEYWORDS = [
  "กาแฟ",
  "คาเฟ่",
  "อาร์ต",
  "ศิลปะ",
  "คราฟต์",
  "ในร่ม",
  "หลบฝุ่น",
  "กลางแจ้ง",
  "ดนตรี",
  "เวิร์กชอป",
  "ตลาด",
  "ธรรมชาติ",
  "จัดทริป",
  "ทริป",
];

function findNearestDistrictInRam(
  lat: number,
  lng: number,
  env: EnvironmentSnapshot
): DistrictPm25 | null {
  const districts = env.districts ?? [];
  if (districts.length === 0) return null;

  let nearest = districts[0];
  let minDist = computeDistanceKm(lat, lng, nearest.lat, nearest.lng);

  for (let i = 1; i < districts.length; i++) {
    const candidate = districts[i];
    const dist = computeDistanceKm(lat, lng, candidate.lat, candidate.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = candidate;
    }
  }
  return nearest;
}

async function buildHostPlanMap(): Promise<Record<string, string>> {
  const hosts = await listHosts();
  const planMap: Record<string, string> = {};
  for (const host of hosts) {
    const plan = (host as { plan?: string }).plan;
    if (plan) {
      planMap[host.id] = plan;
    }
  }
  return planMap;
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signatureHeader = req.headers.get("x-line-signature");

  if (!verifyLineSignature(rawBody, signatureHeader)) {
    return NextResponse.json({ error: "Invalid LINE signature" }, { status: 401 });
  }

  let body: { events?: Array<Record<string, unknown>> };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const events = body.events ?? [];
  const quickReply = buildLocationQuickReply();

  for (const event of events) {
    const replyToken = typeof event.replyToken === "string" ? event.replyToken : undefined;
    if (!replyToken) continue;

    const source = (event.source as { userId?: string } | undefined) ?? {};
    const lineUserId = source.userId ?? "anonymous";
    const explorerHash = hashExplorerId(lineUserId);
    const [env, traffic, pulses, hostPlans] = await Promise.all([
      getChiangMaiEnvironment(),
      getChiangMaiTraffic(),
      listPulses(),
      buildHostPlanMap(),
    ]);

    if (event.type === "message") {
      const message = (event.message as Record<string, unknown> | undefined) ?? {};

      // Case 1: Explorer shares live location -> rank in RAM (Zero Location Retention)
      if (message.type === "location") {
        const lat = Number(message.latitude ?? OLD_CITY_LAT);
        const lng = Number(message.longitude ?? OLD_CITY_LNG);
        const nearestDistrict = findNearestDistrictInRam(lat, lng, env);

        const { ranked, estimatedTokens } = await rankPulses({
          lat,
          lng,
          env,
          pulses,
          hostPlans,
          traffic,
        });

        await logTelemetry({
          eventType: "discovery_ram_only",
          explorerHash,
          llmTokensEst: estimatedTokens,
        });

        if (ranked.length === 0) {
          await replyLineMessages(replyToken, [
            {
              type: "text",
              text: "ขออภัย ตอนนี้ยังไม่มี Pulse ที่เปิดรับ Pass ใกล้คุณ ลองเลือกหมวดหมู่ด้านล่างแทนได้ครับ",
              quickReply,
            },
          ]);
          continue;
        }

        const districtSummary = nearestDistrict
          ? `ย่าน${nearestDistrict.district} ตอนนี้ PM2.5 ${nearestDistrict.pm25} µg/m³ (${nearestDistrict.recommendIndoor ? "แนะนำพื้นที่ในร่ม" : "อากาศดี"})`
          : `เชียงใหม่ตอนนี้ PM2.5 ${env.pm25} µg/m³ (${env.recommendIndoor ? "แนะนำพื้นที่ในร่ม" : "อากาศดี"})`;

        const flex = buildPulseCarouselFlex(ranked, env, hostPlans);
        await replyLineMessages(replyToken, [
          {
            type: "text",
            text: `${districtSummary}\nคัด ${ranked.length} Pulse ใกล้คุณใน RAM โดยไม่บันทึกพิกัด GPS`,
          },
          { ...flex, quickReply },
        ]);
        continue;
      }

      // Case 2: Text message (natural Thai intent -> Trip or ranked Pulses, else welcome)
      if (message.type === "text") {
        const text = String(message.text ?? "").trim();
        const intent = await parseExplorerIntent(text);
        const matchedDistrict = intent.district
          ? env.districts?.find((d) => d.district === intent.district)
          : undefined;
        const anchorLat = matchedDistrict?.lat ?? OLD_CITY_LAT;
        const anchorLng = matchedDistrict?.lng ?? OLD_CITY_LNG;

        // 2a) Trip request (e.g. "จัดทริป 4 ชม.", "มีเวลา 2 ชม. แถวนิมมาน")
        if (intent.durationHours) {
          const trip = await buildLineTrip({
            lat: anchorLat,
            lng: anchorLng,
            env,
            durationHours: intent.durationHours,
            pulses,
            hostPlans,
            query: text,
            traffic,
          });

          await logTelemetry({
            eventType: "discovery_ram_only",
            explorerHash,
            llmTokensEst: trip.estimatedTokens,
          });

          if (trip.stops.length > 0) {
            const tripFlex = buildTripCarouselFlex(trip, env);
            await replyLineMessages(replyToken, [
              {
                type: "text",
                text: `${trip.summaryTh}\nเลื่อนดูแต่ละจุดแล้วกดรับ Pass ฟรีได้เลย`,
              },
              { ...tripFlex, quickReply },
            ]);
            continue;
          }
        }

        // 2b) Natural query or mood keyword search
        const hasStructuredIntent = Boolean(
          intent.district ||
            intent.vibe ||
            intent.preferIndoor !== undefined ||
            MOOD_KEYWORDS.some((kw) => text.toLowerCase().includes(kw))
        );

        if (hasStructuredIntent) {
          const { ranked, estimatedTokens } = await rankPulses({
            lat: anchorLat,
            lng: anchorLng,
            env,
            query: text,
            pulses,
            hostPlans,
            traffic,
          });

          await logTelemetry({
            eventType: "discovery_ram_only",
            explorerHash,
            llmTokensEst: estimatedTokens,
          });

          if (ranked.length > 0) {
            const flex = buildPulseCarouselFlex(ranked, env, hostPlans);
            const anchorLabel = matchedDistrict
              ? `ย่าน${matchedDistrict.district} (PM2.5 ${matchedDistrict.pm25} µg/m³)`
              : "คูเมือง (แชร์โลเคชันเพื่อคำนวณระยะทางจริง)";
            await replyLineMessages(replyToken, [
              {
                type: "text",
                text: `คัดกิจกรรมสำหรับ "${text}" · อ้างอิง${anchorLabel}`,
              },
              { ...flex, quickReply },
            ]);
            continue;
          }
        }

        // 2c) Default welcome message
        await replyLineMessages(replyToken, [
          {
            type: "text",
            text: `สวัสดีจาก Painaidee_CNX\nเชียงใหม่ตอนนี้ PM2.5 เฉลี่ย ${env.pm25} µg/m³ (${env.recommendIndoor ? "แนะนำพื้นที่ในร่ม" : "อากาศดีเหมาะเดินเที่ยว"})\n\nเลือก "แชร์โลเคชันใกล้ตัว" เพื่อดู Pulse ใกล้คุณ หรือพิมพ์เช่น "มีเวลา 4 ชม. แถวนิมมาน อยากนั่งคาเฟ่หลบฝุ่น"`,
            quickReply,
          },
        ]);
      }
      continue;
    }

    // Case 3: Postback to claim a single-use signed Pass
    if (event.type === "postback") {
      const postback = (event.postback as { data?: string } | undefined) ?? {};
      const params = new URLSearchParams(postback.data ?? "");
      if (params.get("action") !== "claim_pass") continue;

      const pulseId = params.get("pulseId");
      if (!pulseId) continue;

      const rate = checkRateLimit(explorerHash, 5, 60 * 60 * 1000);
      if (!rate.allowed) {
        await logTelemetry({
          eventType: "rate_limited",
          explorerHash,
          pulseId,
        });
        await replyLineMessages(replyToken, [
          {
            type: "text",
            text: "คุณขอรับ Pass ครบโควตาชั่วโมงนี้แล้ว (สูงสุด 5 สิทธิ์/ชม.) เพื่อป้องกันการกักตุนสิทธิ์ ลองใหม่ภายหลังครับ",
            quickReply,
          },
        ]);
        continue;
      }

      const result = await issuePass(pulseId, explorerHash, 4);
      if ("error" in result) {
        await replyLineMessages(replyToken, [
          {
            type: "text",
            text: result.error,
            quickReply,
          },
        ]);
        continue;
      }

      const passCard = buildPassConfirmationFlex(result.pass, result.pulse);
      await replyLineMessages(replyToken, [{ ...passCard, quickReply }]);
    }
  }

  return NextResponse.json({ ok: true });
}

async function replyLineMessages(replyToken: string, messages: Array<Record<string, unknown>>) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
  if (!token) {
    console.log("[DEV MOCK LINE REPLY]", JSON.stringify(messages, null, 2));
    return;
  }

  const res = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      replyToken,
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("[LINE REPLY ERROR]", res.status, errText);
    // Fallback to plain text if Flex payload is rejected
    const altText = messages
      .map((m) => String(m.altText ?? m.text ?? ""))
      .filter(Boolean)
      .join("\n");
    if (altText && messages.some((m) => m.type === "flex")) {
      await fetch("https://api.line.me/v2/bot/message/reply", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          replyToken,
          messages: [{ type: "text", text: altText }],
        }),
      });
    }
  }
}
