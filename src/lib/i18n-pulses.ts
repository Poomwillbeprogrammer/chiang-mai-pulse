import { CrowdLevel, Pulse } from "@/types/domain";

export type Locale = "th" | "en";

export const DISTRICT_LABELS_EN: Record<string, string> = {
  "นิมมาน": "Nimman",
  "คูเมือง": "Old City",
  "สันติธรรม": "Santitham",
  "ช้างม่อย": "Chang Moi",
  "วัดเกต": "Wat Ket",
  "สุเทพ": "Suthep",
  "แม่ริม": "Mae Rim",
};

export const CATEGORY_LABELS_EN: Record<Pulse["category"], string> = {
  art: "Art",
  market: "Market",
  workshop: "Workshop",
  cafe: "Cafe",
  nature: "Nature",
  music: "Music",
};

export const CATEGORY_LABELS_TH: Record<Pulse["category"], string> = {
  art: "ศิลปะ",
  market: "ตลาด",
  workshop: "เวิร์กชอป",
  cafe: "คาเฟ่",
  nature: "ธรรมชาติ",
  music: "ดนตรี",
};

export const PULSE_EN_TRANSLATIONS: Record<
  string,
  { title: string; description: string; passPerk: string }
> = {
  "pulse-baan-kang-wat": {
    title: "Afternoon Ceramic Wheel Workshop — Baan Kang Wat",
    description:
      "Shaded artist village under big trees with calm vibes. Shape a ceramic cup and browse local craft studios.",
    passPerk: "50 THB off workshop + 1 free herbal drink",
  },
  "pulse-chang-moi-art": {
    title: "Contemporary Lanna Photo Exhibition — Chang Moi",
    description:
      "Air-conditioned shophouse gallery featuring local photographers guiding visitors through Chiang Mai heritage stories.",
    passPerk: "Free admission + 1 limited-edition postcard",
  },
  "pulse-ang-kaew-acoustic": {
    title: "Sunset Acoustic Live by Ang Kaew — CMU",
    description:
      "Student and indie musicians playing live beside Ang Kaew reservoir in the cool evening breeze.",
    passPerk: "Free Painaidee_CNX sticker + front-row lawn priority",
  },
  "pulse-nimman-slowbar": {
    title: "Mae Chan Tai Drip Coffee Tasting — Nimman Soi 9",
    description:
      "Quiet air-conditioned specialty bar, ideal for focused work or chatting with baristas about Northern Thai beans.",
    passPerk: "Free Single Origin bean upgrade on 1 cup",
  },
  "pulse-thaphae-indie-books": {
    title: "Indie Book Talk & Tea Pairing — East Old City",
    description:
      "Cozy air-conditioned independent bookshop in the Old City with a reading nook and postcard writing corner.",
    passPerk: "Free handmade bookmark + 20% off drinks",
  },
  "pulse-santitham-vinyl": {
    title: "Jazz & Soul Vinyl Listening Bar — Santitham",
    description:
      "Tucked-away vinyl lounge in quiet Santitham lane with warm analog sound and indoor air purifiers.",
    passPerk: "1 free local craft fruit soda",
  },
  "pulse-watket-tea": {
    title: "Lanna Herbal Tea Blending Workshop — Wat Ket",
    description:
      "Restored air-conditioned teak house on the Ping River east bank teaching traditional Northern herbal blends.",
    passPerk: "1 free take-home herbal tea sachet",
  },
  "pulse-kalm-weaving": {
    title: "Ethnic Handwoven Textile Exhibition — South Old City",
    description:
      "Contemporary arts & cultural house in the Old City showcasing hill-tribe weaving and indoor exhibitions.",
    passPerk: "30% off admission + woven-motif notebook",
  },
  "pulse-nimman-printmaking": {
    title: "Rubber-Stamp Printmaking Session — Nimman Soi 13",
    description:
      "Intimate indoor studio teaching Chiang Mai temple and floral block printing in a quick 45-minute session.",
    passPerk: "1 free custom hand-printed cotton tote",
  },
  "pulse-santitham-zines": {
    title: "Indie Zine & Illustration Fair — Santitham",
    description:
      "Air-conditioned studio market bringing together 15+ local Chiang Mai illustrators and indie printmakers.",
    passPerk: "Free set of 3 local illustrator stickers",
  },
  "pulse-jingjai-market": {
    title: "Organic Farmers & Local Produce Market — North Chang Moi",
    description:
      "Meet real growers from Doi Saket and Mae Taeng with seasonal northern fruit and traditional homemade sweets.",
    passPerk: "1 free fresh-pressed organic sugarcane juice",
  },
  "pulse-three-kings-sketch": {
    title: "Old City Architecture Urban Sketching Walk",
    description:
      "Guided outdoor sketching walk around Three Kings Monument and historic Wat Inthakhin timber halls.",
    passPerk: "Free pocket watercolor kit loan + 2 sketch sheets",
  },
  "pulse-watket-riverwalk": {
    title: "Historic Wat Ket Heritage & Snack Walk",
    description:
      "Easy 1.2 km walking route past gingerbread houses, Wat Ket Museum, and heritage Ping River snack shops.",
    passPerk: "Secret Wat Ket map + 1 traditional Thai sweet box",
  },
  "pulse-nimman-courtyard-jazz": {
    title: "Brick Courtyard Live Jazz Night — Nimman",
    description:
      "Contemporary jazz band performing outdoors in the open brick courtyard with a warm evening crowd.",
    passPerk: "40 THB off event beverages",
  },
  "pulse-maerim-herb-garden": {
    title: "Organic Farm & Edible Flower Walk — Mae Rim",
    description:
      "Small hillside organic farm in Mae Rim open for garden strolls and fresh butterfly-pea flower picking.",
    passPerk: "1 free fresh farm-picked salad box",
  },
  "pulse-suthep-nature-trail": {
    title: "Wat Pha Lat Forest Trail — Doi Suthep Foothills",
    description:
      "Lush 1-hour jungle creek hike up to hidden forest temple Wat Pha Lat, ideal for morning nature lovers.",
    passPerk: "Doi Suthep flora guide map + 1 mineral water",
  },
  "pulse-changmoi-craft-market": {
    title: "Rattan & Natural Indigo Alley Market — Chang Moi",
    description:
      "Charming alley craft market featuring heritage basket weavers and natural indigo dye artisans.",
    passPerk: "1 free hand-woven mini rattan keychain",
  },
  "pulse-santitham-night-cafe": {
    title: "Garden Acoustic & Matcha Bar — Santitham",
    description:
      "Backyard garden hangout in the student quarter serving homemade ceremonial matcha with gentle folk music.",
    passPerk: "Free 1 daifuku sweet with any matcha order",
  },
  "pulse-graph-one-nimman": {
    title: "GRAPH One Nimman — Signature Cold Brew",
    description:
      "Renowned specialty coffee studio in One Nimman featuring inventive cold brew creations in a cool loft setting.",
    passPerk: "25 THB off Signature Cold Brew",
  },
  "pulse-ristr8to-nimman": {
    title: "Ristr8to Original — World-Class Latte Art",
    description:
      "Iconic Nimman espresso bar between Soi 3 and 5 showcasing precision latte art and curated single-origin roasts.",
    passPerk: "Limited sticker + 15% off Satan Latte",
  },
  "pulse-akha-ama-phrasingh": {
    title: "Akha Ama Phrasingh — Doi Chang Social Coffee",
    description:
      "Calm indoor community coffee house near Wat Phra Singh serving ethically grown Akha highland Arabica beans.",
    passPerk: "Free homemade cookie with any drip coffee",
  },
  "pulse-north-gate-jazz": {
    title: "The North Gate Jazz Co-Op — Live Jam at Chang Phuak",
    description:
      "Legendary Chiang Mai jazz club by the north moat gate hosting nightly live sets and open musician jams.",
    passPerk: "Priority music-zone entry + 30 THB off drinks",
  },
  "pulse-woo-cafe-watket": {
    title: "Woo Cafe & Art Gallery — Botanical House Wat Ket",
    description:
      "Heritage house on Charoen Rat Road blending fresh florals, northern dining, and an air-conditioned art gallery.",
    passPerk: "Free 2F art gallery entry + 10% off cakes",
  },
  "pulse-warorot-market": {
    title: "Warorot Market (Kad Luang) — Heritage Grand Market",
    description:
      "Bustling historic market by the Ping River packed with northern sausage, crispy pork skin, blooms, and local snacks.",
    passPerk: "30 THB discount voucher at partner gift stalls",
  },
  "pulse-baristro-asian-style": {
    title: "The Baristro Asian Style — Zen Roastery Suthep",
    description:
      "Minimalist Lanna-meets-Japanese cafe behind CMU with a calm air-conditioned Slow Bar and garden corners.",
    passPerk: "Redeem Pass for 40 THB off specialty drinks",
  },
  "pulse-queen-sirikit-garden": {
    title: "Queen Sirikit Botanic Garden — Mae Rim",
    description:
      "Scenic mountain Canopy Walkway above Mae Rim forest plus glasshouses filled with rare tropical flora.",
    passPerk: "20 THB off entry ticket + Canopy Walkway map",
  },
};

export function localizePulse(pulse: Pulse, locale: Locale): Pulse {
  if (locale === "th") return pulse;
  const translated = PULSE_EN_TRANSLATIONS[pulse.id];
  if (!translated) return pulse;
  return {
    ...pulse,
    title: translated.title,
    description: translated.description,
    passPerk: translated.passPerk,
  };
}

export function localizeDistrict(district: string, locale: Locale): string {
  if (locale === "th") return district;
  return DISTRICT_LABELS_EN[district.trim()] ?? district;
}

export function localizeCategory(category: Pulse["category"], locale: Locale): string {
  return locale === "en" ? CATEGORY_LABELS_EN[category] : CATEGORY_LABELS_TH[category];
}

export function localizeCrowdLabel(level: CrowdLevel, locale: Locale): string {
  if (locale === "en") {
    if (level === "low") return "Quiet";
    if (level === "moderate") return "Lively";
    return "Busy";
  }
  if (level === "low") return "โล่ง";
  if (level === "moderate") return "คึกคัก";
  return "หนาแน่น";
}

export function localizeApiError(
  raw: string | undefined,
  locale: Locale,
  fallbackEn: string
): string {
  if (locale === "th") return raw || fallbackEn;
  if (!raw) return fallbackEn;
  const msg = raw.toLowerCase();
  if (msg.includes("401") || msg.includes("เข้าสู่ระบบ") || msg.includes("unauthorized")) {
    return "Please sign in as Explorer first to claim a Pass.";
  }
  if (msg.includes("ใช้สิทธิ์ pass ของพิกัดลับนี้ไปแล้ว")) {
    return "This account has already redeemed a Pass for this Hidden Gem (limit 1 per account).";
  }
  if (msg.includes("ถูกจองครบแล้ว")) {
    return "All Passes for this Hidden Gem have been claimed.";
  }
  if (msg.includes("rate limit") || msg.includes("เกินโควตา") || msg.includes("ชั่วโมง")) {
    return "Rate limit reached (max 5 Pass claims/hour). Please try again shortly.";
  }
  if (msg.includes("not verified") || msg.includes("ยืนยันตัวตน")) {
    return "Host not verified — only Admin-verified Hosts can publish Hidden Gems.";
  }
  if (msg.includes("subscription_quota_exceeded") || msg.includes("แพ็กเกจ")) {
    return "Your current Host Subscription quota is full. Upgrade to Pro or City Partner to add more.";
  }
  if (msg.includes("ชื่อเดียวกัน")) {
    return "A Hidden Gem with this title already exists for your Host.";
  }
  if (msg.includes("anti-scam") || msg.includes("ต้องสงสัย")) {
    return "Blocked by Anti-Scam filter — suspicious payment/shortlink content detected.";
  }
  if (msg.includes("นอกเขตจังหวัดเชียงใหม่")) {
    return "Coordinates must be inside Chiang Mai bounds (lat 18.4–19.3, lng 98.6–99.4).";
  }
  if (msg.includes("เวลาเริ่มกิจกรรม")) {
    return "Start time must be earlier than end time (HH:MM format).";
  }
  if (msg.includes("ชื่อผู้ใช้หรือรหัสผ่าน")) {
    return "Invalid username or password.";
  }
  if (msg.includes("มีชื่อผู้ใช้นี้อยู่แล้ว")) {
    return "This username is already taken.";
  }
  if (msg.includes("เฉพาะร้านค้า")) {
    return "Only Host or Admin accounts can perform this action.";
  }
  if (msg.includes("403") || msg.includes("forbidden")) {
    return "Access denied for your current role.";
  }
  return fallbackEn;
}
