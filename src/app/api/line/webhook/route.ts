import { NextRequest, NextResponse } from "next/server";
import { rankPulses } from "@/lib/ai-matcher";
import { getChiangMaiEnvironment } from "@/lib/environment";
import {
  buildLocationQuickReply,
  buildPassConfirmationFlex,
  buildPulseCarouselFlex,
} from "@/lib/line-flex";
import { checkRateLimit, hashExplorerId, verifyLineSignature } from "@/lib/security";
import { issuePass, listPulses, logTelemetry } from "@/lib/store";

const OLD_CITY_LAT = 18.7883;
const OLD_CITY_LNG = 98.9853;
const MOOD_KEYWORDS = ["กาแฟ", "คาเฟ่", "อาร์ต", "ศิลปะ", "ในร่ม", "กลางแจ้ง", "ดนตรี", "เวิร์กชอป", "ตลาด", "ธรรมชาติ"];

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
    const env = await getChiangMaiEnvironment();
    const pulses = await listPulses();

    if (event.type === "message") {
      const message = (event.message as Record<string, unknown> | undefined) ?? {};

      // Case 1: Explorer shares live location -> rank in RAM (Zero Location Retention)
      if (message.type === "location") {
        const lat = Number(message.latitude ?? OLD_CITY_LAT);
        const lng = Number(message.longitude ?? OLD_CITY_LNG);

        const { ranked, estimatedTokens } = await rankPulses({
          lat,
          lng,
          env,
          pulses,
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
              text: "ขออภัย ตอนนี้ยังไม่มี Pulse ที่เปิดรับสิทธิ์ใกล้คุณครับ ลองใหม่อีกครั้งนะ ✨",
              quickReply,
            },
          ]);
          continue;
        }

        const flex = buildPulseCarouselFlex(ranked, env);
        await replyLineMessages(replyToken, [{ ...flex, quickReply }]);
        continue;
      }

      // Case 2: Text message (mood keyword search or welcome with location Quick Reply)
      if (message.type === "text") {
        const text = String(message.text ?? "").trim();
        const isMoodQuery = MOOD_KEYWORDS.some((kw) => text.toLowerCase().includes(kw));

        if (isMoodQuery) {
          const { ranked, estimatedTokens } = await rankPulses({
            lat: OLD_CITY_LAT,
            lng: OLD_CITY_LNG,
            env,
            query: text,
            pulses,
          });

          await logTelemetry({
            eventType: "discovery_ram_only",
            explorerHash,
            llmTokensEst: estimatedTokens,
          });

          if (ranked.length > 0) {
            const flex = buildPulseCarouselFlex(ranked, env);
            await replyLineMessages(replyToken, [
              {
                type: "text",
                text: `จัดให้สำหรับ "${text}" (อ้างอิงจากคูเมือง — กดแชร์โลเคชันเพื่อดูระยะทางจริงได้เลย!)`,
              },
              { ...flex, quickReply },
            ]);
            continue;
          }
        }

        await replyLineMessages(replyToken, [
          {
            type: "text",
            text: `สวัสดีครับ! เชียงใหม่ตอนนี้ PM2.5 = ${env.pm25} µg/m³ (${env.recommendIndoor ? "แนะนำกิจกรรมในร่ม" : "อากาศดี เที่ยวสบาย"})\nกดปุ่ม "📍 แชร์โลเคชันใกล้ตัว" ด้านล่างเพื่อรับ Pulse เด็ดๆ พร้อม Pass ฟรีได้เลยครับ ✨`,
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
            text: "คุณขอรับ Pass ครบโควตาชั่วโมงนี้แล้ว (สูงสุด 5 สิทธิ์/ชม.) เพื่อป้องกันการกักตุนสิทธิ์ ลองใหม่ภายหลังนะครับ 🛡️",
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
    const altText = messages.map((m) => String(m.altText ?? m.text ?? "")).filter(Boolean).join("\n");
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
