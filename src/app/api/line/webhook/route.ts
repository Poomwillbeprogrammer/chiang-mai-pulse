import { NextRequest, NextResponse } from "next/server";
import { getChiangMaiEnvironment } from "@/lib/environment";
import { computeDistanceKm, hashExplorerId, signPass } from "@/lib/security";
import { SAMPLE_PULSES } from "@/data/pulses";

/**
 * LINE OA Webhook (Person 1 owns this file)
 * - Uses LINE Reply API (FREE & unlimited -> satisfies Twist C: <= 100 THB/month)
 * - Zero Location Retention (lat/lng used in RAM only -> satisfies Cyber/PDPA)
 */
export async function POST(req: NextRequest) {
  const body = await req.json();
  const events = body.events ?? [];

  for (const event of events) {
    if (event.type !== "message" || !event.replyToken) continue;

    const lineUserId: string = event.source?.userId ?? "anonymous";
    const explorerHash = hashExplorerId(lineUserId);
    const env = await getChiangMaiEnvironment();

    // Case 1: Explorer shares live location -> rank nearby Pulses in RAM (Zero Location Retention)
    if (event.message?.type === "location") {
      const { latitude, longitude } = event.message;
      const ranked = SAMPLE_PULSES.map((pulse) => ({
        pulse,
        distanceKm: Math.round(computeDistanceKm(latitude, longitude, pulse.lat, pulse.lng) * 10) / 10,
      }))
        .sort((a, b) => {
          // Prefer indoor when Chiang Mai PM2.5 is high
          if (env.recommendIndoor && a.pulse.setting !== b.pulse.setting) {
            return a.pulse.setting === "indoor" ? -1 : 1;
          }
          return a.distanceKm - b.distanceKm;
        })
        .slice(0, 3);

      const top = ranked[0];
      const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
      const passCode = signPass(top.pulse.id, explorerHash, expiresAt);

      const replyText = [
        `📍 เชียงใหม่ตอนนี้ PM2.5 = ${env.pm25} µg/m³ (${env.recommendIndoor ? "แนะนำกิจกรรมในร่ม" : "อากาศดี เที่ยวได้ทั้งในร่ม/กลางแจ้ง"})`,
        ``,
        `✨ แนะนำใกล้คุณ (${top.distanceKm} กม.):`,
        `${top.pulse.title}`,
        `🎁 สิทธิ์ Pass: ${top.pulse.passPerk}`,
        `🔐 รหัส Pass (ใช้ครั้งเดียว): ${passCode}`,
        ``,
        `🛡️ ระบบไม่เก็บพิกัด GPS ของคุณลงฐานข้อมูล (PDPA)`,
      ].join("\n");

      await replyLineMessage(event.replyToken, replyText);
    } else {
      await replyLineMessage(
        event.replyToken,
        "สวัสดีครับ! กดปุ่ม + แล้วแชร์โลเคชันมาได้เลย เดี๋ยว Chiang Mai Pulse หากิจกรรมเด็ดๆ ใกล้คุณที่คนยังไม่ค่อยรู้ให้ครับ ✨"
      );
    }
  }

  return NextResponse.json({ ok: true });
}

async function replyLineMessage(replyToken: string, text: string) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) {
    console.log("[DEV MOCK LINE REPLY]", text);
    return;
  }

  await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: "text", text }],
    }),
  });
}
