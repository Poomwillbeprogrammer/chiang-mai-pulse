import { NextRequest, NextResponse } from "next/server";
import { hasSuspiciousContent } from "@/lib/security";
import { createPulse, getHostById, listHosts, listPulses, logTelemetry } from "@/lib/store";
import { Pulse } from "@/types/domain";

const VALID_CATEGORIES: Pulse["category"][] = ["art", "market", "workshop", "cafe", "nature", "music"];
const VALID_SETTINGS: Pulse["setting"][] = ["indoor", "outdoor"];

export async function GET() {
  const [pulses, hosts] = await Promise.all([listPulses(), listHosts()]);
  return NextResponse.json({ pulses, hosts });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const hostId = String(body.hostId ?? "").trim();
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
  const maxPasses = Math.max(1, Math.min(500, Number(body.maxPasses ?? 30)));

  if (!hostId || !title || !description || !passPerk) {
    return NextResponse.json(
      { error: "กรุณากรอก Host, ชื่อ Pulse, รายละเอียด และสิทธิ์ Pass ให้ครบถ้วน" },
      { status: 400 }
    );
  }

  if (!VALID_CATEGORIES.includes(category) || !VALID_SETTINGS.includes(setting)) {
    return NextResponse.json({ error: "หมวดหมู่หรือประเภทพื้นที่ไม่ถูกต้อง" }, { status: 400 });
  }

  // Cyber Gate 1: Verified Host Check
  const host = await getHostById(hostId);
  if (!host || !host.verified) {
    return NextResponse.json(
      { error: "Host not verified — เฉพาะ Host ที่ผ่านการยืนยันตัวตนแล้วเท่านั้นจึงจะสร้าง Pulse ได้" },
      { status: 403 }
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
  });

  return NextResponse.json({ pulse }, { status: 201 });
}
