import { getDistrictEnvironment, LineTripResult } from "@/lib/ai-matcher";
import { CrowdLevel, EnvironmentSnapshot, Pass, Pulse, RankedPulse } from "@/types/domain";

const SITE_ORIGIN = "https://chiang-mai-pulse.vercel.app";

// Lanna Field Guide & Civic Ledger palette (DESIGN.md)
const COLORS = {
  stonePaper: "#F5F3EE",
  ledgerWhite: "#FFFFFF",
  stoneTint: "#ECE8DF",
  hairlineRule: "#D8D2C6",
  charcoalInk: "#14181F",
  slateSecondary: "#464E5C",
  mutedCaption: "#636B78",
  terracotta: "#C84B31",
  jadeVerified: "#0D7A5F",
  amberAqi: "#995800",
} as const;

function getPulseCoverUrl(pulse: Pulse): string {
  if (pulse.imageUrl?.startsWith("http")) {
    return pulse.imageUrl;
  }
  const path = pulse.imageUrl || `/images/cat-${pulse.category}.jpg`;
  return `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

function getPulseMapsUrl(pulse: Pulse): string {
  return (
    pulse.googleMapsUrl ||
    `https://www.google.com/maps/search/?api=1&query=${pulse.lat},${pulse.lng}`
  );
}

function isFeaturedHost(hostId: string, hostPlans?: Record<string, string>): boolean {
  const plan = hostPlans?.[hostId];
  return plan === "pro" || plan === "city_partner";
}

function getCrowdBadge(level?: CrowdLevel): { label: string; color: string } | null {
  if (level === "low") {
    return { label: "โล่ง", color: COLORS.jadeVerified };
  }
  if (level === "moderate") {
    return { label: "คึกคัก", color: COLORS.amberAqi };
  }
  if (level === "high") {
    return { label: "หนาแน่น", color: COLORS.terracotta };
  }
  return null;
}

function buildMetaPill(text: string, textColor: string, bgColor: string, borderColor?: string) {
  return {
    type: "box",
    layout: "baseline",
    backgroundColor: bgColor,
    cornerRadius: "4px",
    paddingStart: "6px",
    paddingEnd: "6px",
    paddingTop: "2px",
    paddingBottom: "2px",
    ...(borderColor ? { borderColor, borderWidth: "1px" } : {}),
    flex: 0,
    contents: [
      {
        type: "text",
        text,
        size: "xxs",
        weight: "bold",
        color: textColor,
        flex: 0,
      },
    ],
  };
}

export function buildLocationQuickReply() {
  return {
    items: [
      {
        type: "action",
        action: {
          type: "location",
          label: "แชร์โลเคชันใกล้ตัว",
        },
      },
      {
        type: "action",
        action: {
          type: "message",
          label: "จัดทริป 4 ชม.",
          text: "จัดทริป 4 ชม.",
        },
      },
      {
        type: "action",
        action: {
          type: "message",
          label: "คาเฟ่ในร่ม",
          text: "คาเฟ่ในร่ม",
        },
      },
      {
        type: "action",
        action: {
          type: "message",
          label: "อาร์ต & คราฟต์",
          text: "อาร์ต & คราฟต์",
        },
      },
      {
        type: "action",
        action: {
          type: "message",
          label: "ดนตรีเย็นนี้",
          text: "ดนตรีเย็นนี้",
        },
      },
    ],
  };
}

export function buildPulseCarouselFlex(
  ranked: RankedPulse[],
  env: EnvironmentSnapshot,
  hostPlans?: Record<string, string>
) {
  const bubbles = ranked.slice(0, 3).map((item) => {
    const { pulse, distanceKm, reasonTh, crowdLevel, estimatedTravelMinutes } = item;
    const remaining = Math.max(0, pulse.maxPasses - pulse.claimedPasses);
    const districtEnv = getDistrictEnvironment(pulse.district, env);
    const pmColor = districtEnv.recommendIndoor ? COLORS.amberAqi : COLORS.jadeVerified;
    const settingTag = pulse.setting === "indoor" ? "INDOOR" : "OUTDOOR";
    const featured = isFeaturedHost(pulse.hostId, hostPlans);
    const crowdBadge = getCrowdBadge(crowdLevel ?? pulse.crowdLevel);
    const travelMin = estimatedTravelMinutes ?? pulse.estimatedTravelMinutes;

    const topMetaContents: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: `${pulse.district} · ${settingTag}`,
        size: "xxs",
        weight: "bold",
        color: COLORS.slateSecondary,
        flex: 1,
        gravity: "center",
      },
      buildMetaPill(
        `PM2.5 ${districtEnv.pm25} µg/m³`,
        pmColor,
        COLORS.stonePaper,
        COLORS.hairlineRule
      ),
    ];

    const statusPills: Array<Record<string, unknown>> = [];
    if (crowdBadge) {
      statusPills.push(
        buildMetaPill(crowdBadge.label, crowdBadge.color, COLORS.stonePaper, COLORS.hairlineRule)
      );
    }
    if (featured) {
      statusPills.push(
        buildMetaPill("FEATURED", COLORS.terracotta, COLORS.stonePaper, COLORS.hairlineRule)
      );
    }

    const timeAndDistance = `${pulse.startsAt}–${pulse.endsAt} · ${distanceKm} กม.${
      travelMin ? ` · ~${travelMin} นาทีเดินทาง` : ""
    }`;

    const bodyContents: Array<Record<string, unknown>> = [
      {
        type: "box",
        layout: "horizontal",
        spacing: "xs",
        alignItems: "center",
        contents: topMetaContents,
      },
      ...(statusPills.length > 0
        ? [
            {
              type: "box",
              layout: "horizontal",
              spacing: "xs",
              margin: "xs",
              contents: statusPills,
            },
          ]
        : []),
      {
        type: "text",
        text: pulse.title,
        weight: "bold",
        size: "md",
        wrap: true,
        color: COLORS.charcoalInk,
        margin: "sm",
      },
      {
        type: "text",
        text: reasonTh,
        size: "xs",
        color: COLORS.slateSecondary,
        wrap: true,
        margin: "xs",
      },
      {
        type: "box",
        layout: "vertical",
        spacing: "xs",
        margin: "sm",
        contents: [
          ...(pulse.googleRating
            ? [
                {
                  type: "text",
                  text: `★ ${pulse.googleRating.toFixed(1)} · ${pulse.googleReviewCount ?? 0} รีวิว`,
                  size: "xs",
                  weight: "bold",
                  color: COLORS.charcoalInk,
                },
              ]
            : []),
          {
            type: "text",
            text: timeAndDistance,
            size: "xs",
            color: COLORS.mutedCaption,
            wrap: true,
          },
        ],
      },
      {
        type: "box",
        layout: "vertical",
        backgroundColor: COLORS.stonePaper,
        borderColor: COLORS.hairlineRule,
        borderWidth: "1px",
        cornerRadius: "6px",
        paddingAll: "10px",
        margin: "md",
        spacing: "xs",
        contents: [
          {
            type: "text",
            text: "PASS PERK",
            size: "xxs",
            weight: "bold",
            color: COLORS.terracotta,
          },
          {
            type: "text",
            text: pulse.passPerk,
            size: "xs",
            weight: "bold",
            color: COLORS.charcoalInk,
            wrap: true,
          },
        ],
      },
    ];

    return {
      type: "bubble",
      size: "mega",
      hero: {
        type: "image",
        url: getPulseCoverUrl(pulse),
        size: "full",
        aspectRatio: "16:10",
        aspectMode: "cover",
        backgroundColor: COLORS.stoneTint,
      },
      body: {
        type: "box",
        layout: "vertical",
        paddingAll: "14px",
        backgroundColor: COLORS.ledgerWhite,
        contents: bodyContents,
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "xs",
        paddingAll: "12px",
        paddingTop: "4px",
        backgroundColor: COLORS.ledgerWhite,
        contents: [
          {
            type: "button",
            style: "primary",
            color: COLORS.terracotta,
            height: "sm",
            action: {
              type: "postback",
              label: `รับ Pass ฟรี · เหลือ ${remaining}`,
              data: `action=claim_pass&pulseId=${pulse.id}`,
              displayText: `ขอรับ Pass: ${pulse.title}`,
            },
          },
          {
            type: "button",
            style: "link",
            color: COLORS.slateSecondary,
            height: "sm",
            action: {
              type: "uri",
              label: "เปิด Google Maps",
              uri: getPulseMapsUrl(pulse),
            },
          },
        ],
      },
      styles: {
        body: { backgroundColor: COLORS.ledgerWhite },
        footer: { backgroundColor: COLORS.ledgerWhite },
      },
    };
  });

  return {
    type: "flex",
    altText: `Painaidee_CNX แนะนำ ${bubbles.length} Pulse ใกล้คุณ (PM2.5 เฉลี่ย ${env.pm25} µg/m³)`,
    contents: {
      type: "carousel",
      contents: bubbles,
    },
  };
}

export function buildTripCarouselFlex(trip: LineTripResult, env: EnvironmentSnapshot) {
  const bubbles = trip.stops.slice(0, 3).map((stop) => {
    const { pulse } = stop;
    const remaining = Math.max(0, pulse.maxPasses - pulse.claimedPasses);
    const pmColor = stop.districtPm25 > 37.5 ? COLORS.amberAqi : COLORS.jadeVerified;
    const settingTag = pulse.setting === "indoor" ? "INDOOR" : "OUTDOOR";
    const stopLabel = `STOP ${String(stop.stopNumber).padStart(2, "0")}`;
    const crowdBadge = getCrowdBadge(stop.crowdLevel);
    const hopText =
      stop.stopNumber === 1
        ? `${stop.distanceFromStartKm} กม. จากจุดเริ่มต้น · ~${stop.travelMinutesFromPrev} นาทีเดินทาง`
        : `+${stop.distanceFromPrevKm} กม. จากจุดก่อนหน้า · ~${stop.travelMinutesFromPrev} นาทีเดินทาง`;

    const topRowContents: Array<Record<string, unknown>> = [
      buildMetaPill(stopLabel, COLORS.ledgerWhite, COLORS.terracotta),
      {
        type: "text",
        text: stop.timeSlot,
        size: "xs",
        weight: "bold",
        color: COLORS.charcoalInk,
        flex: 1,
        gravity: "center",
      },
      buildMetaPill(
        `PM2.5 ${stop.districtPm25}`,
        pmColor,
        COLORS.stonePaper,
        COLORS.hairlineRule
      ),
    ];

    const subMetaContents: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: `${pulse.district} · ${settingTag}${stop.featured ? " · FEATURED" : ""}`,
        size: "xxs",
        weight: "bold",
        color: COLORS.mutedCaption,
        flex: 1,
        gravity: "center",
      },
      ...(crowdBadge
        ? [buildMetaPill(crowdBadge.label, crowdBadge.color, COLORS.stonePaper, COLORS.hairlineRule)]
        : []),
    ];

    return {
      type: "bubble",
      size: "mega",
      hero: {
        type: "image",
        url: getPulseCoverUrl(pulse),
        size: "full",
        aspectRatio: "16:10",
        aspectMode: "cover",
        backgroundColor: COLORS.stoneTint,
      },
      body: {
        type: "box",
        layout: "vertical",
        paddingAll: "14px",
        backgroundColor: COLORS.ledgerWhite,
        contents: [
          {
            type: "box",
            layout: "horizontal",
            spacing: "xs",
            alignItems: "center",
            contents: topRowContents,
          },
          {
            type: "box",
            layout: "horizontal",
            spacing: "xs",
            alignItems: "center",
            margin: "sm",
            contents: subMetaContents,
          },
          {
            type: "text",
            text: pulse.title,
            weight: "bold",
            size: "md",
            wrap: true,
            color: COLORS.charcoalInk,
            margin: "xs",
          },
          {
            type: "text",
            text: stop.reasonTh,
            size: "xs",
            color: COLORS.slateSecondary,
            wrap: true,
            margin: "xs",
          },
          {
            type: "box",
            layout: "vertical",
            spacing: "xs",
            margin: "sm",
            contents: [
              ...(pulse.googleRating
                ? [
                    {
                      type: "text",
                      text: `★ ${pulse.googleRating.toFixed(1)} · ${pulse.googleReviewCount ?? 0} รีวิว`,
                      size: "xs",
                      weight: "bold",
                      color: COLORS.charcoalInk,
                    },
                  ]
                : []),
              {
                type: "text",
                text: hopText,
                size: "xs",
                color: COLORS.mutedCaption,
                wrap: true,
              },
            ],
          },
          {
            type: "box",
            layout: "vertical",
            backgroundColor: COLORS.stonePaper,
            borderColor: COLORS.hairlineRule,
            borderWidth: "1px",
            cornerRadius: "6px",
            paddingAll: "10px",
            margin: "md",
            spacing: "xs",
            contents: [
              {
                type: "text",
                text: "PASS PERK",
                size: "xxs",
                weight: "bold",
                color: COLORS.terracotta,
              },
              {
                type: "text",
                text: pulse.passPerk,
                size: "xs",
                weight: "bold",
                color: COLORS.charcoalInk,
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
        paddingAll: "12px",
        paddingTop: "4px",
        backgroundColor: COLORS.ledgerWhite,
        contents: [
          {
            type: "button",
            style: "primary",
            color: COLORS.terracotta,
            height: "sm",
            action: {
              type: "postback",
              label: `รับ Pass · เหลือ ${remaining}`,
              data: `action=claim_pass&pulseId=${pulse.id}`,
              displayText: `ขอรับ Pass: ${pulse.title}`,
            },
          },
          {
            type: "button",
            style: "link",
            color: COLORS.slateSecondary,
            height: "sm",
            action: {
              type: "uri",
              label: "เปิด Google Maps",
              uri: getPulseMapsUrl(pulse),
            },
          },
        ],
      },
      styles: {
        body: { backgroundColor: COLORS.ledgerWhite },
        footer: { backgroundColor: COLORS.ledgerWhite },
      },
    };
  });

  return {
    type: "flex",
    altText: `Painaidee_CNX ${trip.summaryTh} (PM2.5 ${env.pm25} µg/m³)`,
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
    altText: `Pass ยืนยันสิทธิ์สำหรับ ${pulse.title}: ${pass.signature} (ใช้ได้ถึง ${expiryTime} น.)`,
    contents: {
      type: "bubble",
      size: "mega",
      header: {
        type: "box",
        layout: "horizontal",
        backgroundColor: COLORS.jadeVerified,
        paddingAll: "12px",
        alignItems: "center",
        contents: [
          {
            type: "text",
            text: "PASS VERIFIED · SINGLE-USE",
            color: COLORS.ledgerWhite,
            size: "xs",
            weight: "bold",
            flex: 1,
          },
          {
            type: "text",
            text: "PAINAIDEE_CNX",
            color: COLORS.stoneTint,
            size: "xxs",
            weight: "bold",
            align: "end",
            flex: 0,
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        paddingAll: "16px",
        backgroundColor: COLORS.ledgerWhite,
        contents: [
          {
            type: "box",
            layout: "vertical",
            backgroundColor: COLORS.stonePaper,
            borderColor: COLORS.jadeVerified,
            borderWidth: "1px",
            cornerRadius: "6px",
            paddingAll: "14px",
            spacing: "xs",
            contents: [
              {
                type: "text",
                text: "CHECK-IN SIGNATURE · ยื่นให้ HOST หน้างาน",
                size: "xxs",
                weight: "bold",
                color: COLORS.slateSecondary,
                align: "center",
              },
              {
                type: "text",
                text: pass.signature,
                size: "xxl",
                weight: "bold",
                align: "center",
                color: COLORS.charcoalInk,
              },
            ],
          },
          {
            type: "separator",
            color: COLORS.hairlineRule,
          },
          {
            type: "box",
            layout: "vertical",
            spacing: "xs",
            contents: [
              {
                type: "text",
                text: pulse.title,
                weight: "bold",
                size: "sm",
                wrap: true,
                color: COLORS.charcoalInk,
              },
              {
                type: "text",
                text: `ย่าน${pulse.district} · ใช้ได้ถึง ${expiryTime} น. (Asia/Bangkok)`,
                size: "xs",
                color: COLORS.slateSecondary,
                wrap: true,
              },
              {
                type: "text",
                text: `สิทธิ์ที่ได้รับ: ${pulse.passPerk}`,
                size: "xs",
                weight: "bold",
                color: COLORS.jadeVerified,
                wrap: true,
                margin: "xs",
              },
            ],
          },
          {
            type: "button",
            style: "link",
            color: COLORS.terracotta,
            height: "sm",
            action: {
              type: "uri",
              label: "นำทางด้วย Google Maps",
              uri: getPulseMapsUrl(pulse),
            },
          },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        paddingAll: "10px",
        backgroundColor: COLORS.stonePaper,
        borderColor: COLORS.hairlineRule,
        borderWidth: "1px",
        contents: [
          {
            type: "text",
            text: "HMAC-SHA256 · Zero GPS Stored",
            size: "xxs",
            weight: "bold",
            color: COLORS.mutedCaption,
            align: "center",
          },
        ],
      },
      styles: {
        body: { backgroundColor: COLORS.ledgerWhite },
        footer: { backgroundColor: COLORS.stonePaper },
      },
    },
  };
}
