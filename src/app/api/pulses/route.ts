import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest, PLAN_LIMITS } from "@/lib/auth";
import { hasSuspiciousContent } from "@/lib/security";
import { createPulse, getHostById, listHosts, listPulses, logTelemetry } from "@/lib/store";
import { Pulse } from "@/types/domain";

const VALID_CATEGORIES: Pulse["category"][] = ["art", "market", "workshop", "cafe", "nature", "music"];
const VALID_SETTINGS: Pulse["setting"][] = ["indoor", "outdoor"];

function parseTimeToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export async function GET() {
  const [pulses, hosts] = await Promise.all([listPulses(), listHosts()]);
  return NextResponse.json({ pulses, hosts });
}

export async function POST(req: NextRequest) {
  // Auth Gate: Require logged-in Host or Admin
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized — กรุณาเข้าสู่ระบบ Host หรือ Admin ก่อนสร้าง Pulse" },
      { status: 401 }
    );
  }
  if (session.role !== "host" && session.role !== "admin") {
    return NextResponse.json(
      { error: "เฉพาะร้านค้า (Host) หรือ Admin เท่านั้นที่สร้างพิกัดลับได้" },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Prevent IDOR: Host can only create Pulses for their own hostId
  const hostId =
    session.role === "host"
      ? session.hostId ?? ""
      : String(body.hostId ?? "").trim();

  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const category = String(body.category ?? "art") as Pulse["category"];
  const setting = String(body.setting ?? "indoor") as Pulse["setting"];
  const lat = Number(body.lat ?? 18.7883);
  const lng = Number(body.lng ?? 98.9853);
  const district = String(body.district ?? "คูเมือง").trim();
  const startsAt = String(body.startsAt ?? "10:00").trim();
  const endsAt = String(body.endsAt ?? "18:00").trim();
  const passPerk = String(body.passPerk ?? "").trim();
  const maxPasses = Number(body.maxPasses ?? 20);

  if (!hostId || !title || !description || !passPerk) {
    return NextResponse.json(
      { error: "กรุณากรอก Host, ชื่อ Pulse, รายละเอียด และสิทธิ์ Pass ให้ครบถ้วน" },
      { status: 400 }
    );
  }

  if (!VALID_CATEGORIES.includes(category) || !VALID_SETTINGS.includes(setting)) {
    return NextResponse.json({ error: "หมวดหมู่หรือประเภทพื้นที่ไม่ถูกต้อง" }, { status: 400 });
  }

  if (!Number.isFinite(maxPasses) || !Number.isInteger(maxPasses) || maxPasses < 1) {
    return NextResponse.json({ error: "จำนวน Pass ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป" }, { status: 400 });
  }

  // Geo-Fence Validation: Chiang Mai Province Bounds
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 18.4 || lat > 19.3 || lng < 98.6 || lng > 99.4) {
    return NextResponse.json(
      { error: "พิกัดอยู่นอกเขตจังหวัดเชียงใหม่ (lat 18.4–19.3, lng 98.6–99.4)" },
      { status: 400 }
    );
  }

  // Time Validation: startsAt < endsAt
  const startMin = parseTimeToMinutes(startsAt);
  const endMin = parseTimeToMinutes(endsAt);
  if (startMin === null || endMin === null || startMin >= endMin) {
    return NextResponse.json(
      { error: "เวลาเริ่มกิจกรรมต้องน้อยกว่าเวลาสิ้นสุด (รูปแบบ HH:MM เช่น 10:00 - 18:00)" },
      { status: 400 }
    );
  }

  // Cyber Gate 1: Verified Host Check
  const host = await getHostById(hostId);
  if (!host || !host.verified) {
    return NextResponse.json(
      { error: "Host not verified — เฉพาะ Host ที่ผ่านการยืนยันตัวตนแล้วเท่านั้นจึงจะสร้าง Pulse ได้" },
      { status: 403 }
    );
  }

  // Subscription Quota Gate (402 Payment Required)
  const currentPlan = host.plan ?? "free";
  const limits = PLAN_LIMITS[currentPlan];
  const allPulses = await listPulses();
  const hostPulses = allPulses.filter((p) => p.hostId === hostId);

  if (maxPasses > limits.maxPassesPerPulse) {
    return NextResponse.json(
      {
        error: `แพ็กเกจ ${limits.label} กำหนดจำนวน Pass ได้สูงสุด ${limits.maxPassesPerPulse} สิทธิ์/Pulse — กรุณาอัปเกรดแพ็กเกจเพื่อเพิ่มโควตา`,
        code: "SUBSCRIPTION_QUOTA_EXCEEDED",
        currentPlan,
        limitType: "maxPasses",
      },
      { status: 402 }
    );
  }

  if (limits.maxActivePulses !== null && hostPulses.length >= limits.maxActivePulses) {
    return NextResponse.json(
      {
        error: `แพ็กเกจ ${limits.label} สร้าง Active Pulse ได้สูงสุด ${limits.maxActivePulses} รายการ (บัญชีนี้มีแล้ว ${hostPulses.length} รายการ) — กรุณาอัปเกรดเป็น Pro หรือ City Partner`,
        code: "SUBSCRIPTION_QUOTA_EXCEEDED",
        currentPlan,
        limitType: "activePulses",
      },
      { status: 402 }
    );
  }

  // Duplicate Title Check within the same Host (409 Conflict)
  const normalizedTitle = title.toLowerCase();
  if (hostPulses.some((p) => p.title.trim().toLowerCase() === normalizedTitle)) {
    return NextResponse.json(
      { error: "Host นี้มี Pulse ชื่อเดียวกันอยู่แล้ว กรุณาตั้งชื่อกิจกรรมใหม่" },
      { status: 409 }
    );
  }

  // Cyber Gate 2: Anti-Scam Filter
  const combinedText = `${title} ${description} ${passPerk}`;
  if (hasSuspiciousContent(combinedText)) {
    await logTelemetry({
      eventType: "scam_blocked",
      explorerHash: `host:${hostId}`,
    });
    return NextResponse.json(
      {
        error:
          "Blocked by Anti-Scam filter — ตรวจพบคำหรือลิงก์ต้องสงสัย (เช่น โอนเงินล่วงหน้า / ลิงก์ย่อ / ชวนออกนอกระบบ)",
      },
      { status: 400 }
    );
  }

  const pulse = await createPulse({
    hostId,
    title,
    description,
    category,
    setting,
    lat,
    lng,
    district,
    startsAt,
    endsAt,
    passPerk,
    maxPasses,
    imageUrl: `/images/cat-${category}.jpg`,
    googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    googleRating: 4.8,
  });

  return NextResponse.json({ pulse }, { status: 201 });
}
