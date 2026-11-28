import { EnvironmentSnapshot, Pass, Pulse, RankedPulse } from "@/types/domain";

export function buildLocationQuickReply() {
  return {
    items: [
      {
        type: "action",
        action: {
          type: "location",
          label: "📍 แชร์โลเคชันใกล้ตัว",
        },
      },
      {
        type: "action",
        action: {
          type: "message",
          label: "☕ คาเฟ่",
          text: "คาเฟ่",
        },
      },
      {
        type: "action",
        action: {
          type: "message",
          label: "🎨 อาร์ต",
          text: "อาร์ต",
        },
      },
      {
        type: "action",
        action: {
          type: "message",
          label: "❄️ ในร่มหลบฝุ่น",
          text: "ในร่ม",
        },
      },
    ],
  };
}

export function buildPulseCarouselFlex(ranked: RankedPulse[], env: EnvironmentSnapshot) {
  const pmBadgeColor = env.recommendIndoor ? "#D97706" : "#059669";
  const pmBadgeText = env.recommendIndoor
    ? `🟠 PM2.5 ${env.pm25} • แนะนำในร่ม`
    : `🟢 PM2.5 ${env.pm25} • อากาศดี`;

  const bubbles = ranked.slice(0, 3).map(({ pulse, distanceKm, reasonTh }) => {
    const remaining = Math.max(0, pulse.maxPasses - pulse.claimedPasses);
    const settingLabel = pulse.setting === "indoor" ? "🏠 ในร่ม" : "🌿 กลางแจ้ง";

    return {
      type: "bubble",
      size: "kilo",
      header: {
        type: "box",
        layout: "horizontal",
        backgroundColor: "#0F172A",
        paddingAll: "12px",
        contents: [
          {
            type: "text",
            text: pmBadgeText,
            color: "#F8FAFC",
            size: "xs",
            weight: "bold",
            flex: 3,
          },
          {
            type: "text",
            text: settingLabel,
            color: pmBadgeColor === "#D97706" ? "#FCD34D" : "#6EE7B7",
            size: "xs",
            weight: "bold",
            align: "end",
            flex: 2,
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        paddingAll: "14px",
        contents: [
          {
            type: "text",
            text: pulse.title,
            weight: "bold",
            size: "md",
            wrap: true,
            color: "#0F172A",
          },
          {
            type: "text",
            text: `📍 ${distanceKm} กม. • ${pulse.district} (${pulse.startsAt}-${pulse.endsAt})`,
            size: "xs",
            color: "#475569",
          },
          {
            type: "text",
            text: `✨ ${reasonTh}`,
            size: "xs",
            color: "#0369A1",
            wrap: true,
          },
          {
            type: "box",
            layout: "vertical",
            backgroundColor: "#F1F5F9",
            cornerRadius: "8px",
            paddingAll: "8px",
            contents: [
              {
                type: "text",
                text: `🎁 Pass: ${pulse.passPerk}`,
                size: "xs",
                weight: "bold",
                color: "#0F172A",
                wrap: true,
              },
            ],
          },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "xs",
        contents: [
          {
            type: "button",
            style: "primary",
            color: "#0EA5E9",
            height: "sm",
            action: {
              type: "postback",
              label: `รับ Pass ฟรี (เหลือ ${remaining})`,
              data: `action=claim_pass&pulseId=${pulse.id}`,
              displayText: `ขอรับ Pass: ${pulse.title}`,
            },
          },
          {
            type: "text",
            text: "🛡️ ไม่เก็บพิกัด GPS ของคุณ (PDPA)",
            size: "xxs",
            color: "#64748B",
            align: "center",
          },
        ],
      },
    };
  });

  return {
    type: "flex",
    altText: `Chiang Mai Pulse แนะนำ ${bubbles.length} กิจกรรมใกล้คุณ (PM2.5 ${env.pm25})`,
    contents: {
      type: "carousel",
      contents: bubbles,
    },
  };
}

export function buildPassConfirmationFlex(pass: Pass, pulse: Pulse) {
  const expiryTime = new Date(pass.expiresAt).toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });

  return {
    type: "flex",
    altText: `รหัส Pass ของคุณ: ${pass.signature}`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#065F46",
        paddingAll: "14px",
        contents: [
          {
            type: "text",
            text: "✅ PASS READY • ยื่นให้ Host หน้างาน",
            color: "#ECFDF5",
            size: "xs",
            weight: "bold",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        paddingAll: "16px",
        contents: [
          {
            type: "text",
            text: pass.signature,
            size: "xxl",
            weight: "bold",
            align: "center",
            color: "#0F172A",
          },
          {
            type: "separator",
          },
          {
            type: "text",
            text: pulse.title,
            weight: "bold",
            size: "sm",
            wrap: true,
            color: "#0F172A",
          },
          {
            type: "text",
            text: `📍 ย่าน${pulse.district} • ใช้ได้ถึง ${expiryTime} น.`,
            size: "xs",
            color: "#475569",
          },
          {
            type: "text",
            text: `🎁 สิทธิ์: ${pulse.passPerk}`,
            size: "xs",
            weight: "bold",
            color: "#0369A1",
            wrap: true,
          },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        paddingAll: "10px",
        backgroundColor: "#F8FAFC",
        contents: [
          {
            type: "text",
            text: "🛡️ สิทธิ์ใช้ครั้งเดียว (HMAC) • ไม่เก็บพิกัด GPS (PDPA)",
            size: "xxs",
            color: "#64748B",
            align: "center",
          },
        ],
      },
    },
  };
}
