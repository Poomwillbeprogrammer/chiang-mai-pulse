import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { SPOTLIGHT_DAYS_BY_PLAN } from "@/lib/spotlight";
import { updateHostPlan } from "@/lib/store";
import { SubscriptionPlan } from "@/types/domain";

const VALID_PLANS: SubscriptionPlan[] = ["free", "pro", "city_partner"];

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบ Host หรือ Admin ก่อนเปลี่ยนแพ็กเกจ" },
      { status: 401 }
    );
  }

  if (session.role !== "host" && session.role !== "admin") {
    return NextResponse.json({ error: "ไม่มีสิทธิ์ใช้งานส่วนนี้" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const plan = String(body.plan ?? "").trim() as SubscriptionPlan;
  if (!VALID_PLANS.includes(plan)) {
    return NextResponse.json(
      { error: "แพ็กเกจไม่ถูกต้อง (รองรับ free, pro, city_partner)" },
      { status: 400 }
    );
  }

  const requestedHostId = typeof body.hostId === "string" ? body.hostId.trim() : "";
  let targetHostId = requestedHostId;

  if (session.role === "host") {
    if (!session.hostId) {
      return NextResponse.json({ error: "ไม่พบบัญชี Host ที่ผูกกับเซสชันนี้" }, { status: 403 });
    }
    if (requestedHostId && requestedHostId !== session.hostId) {
      return NextResponse.json(
        { error: "Host สามารถอัปเกรดแพ็กเกจของบัญชีตนเองได้เท่านั้น" },
        { status: 403 }
      );
    }
    targetHostId = session.hostId;
  } else if (!targetHostId) {
    return NextResponse.json({ error: "กรุณาระบุ hostId ที่ต้องการอัปเกรด" }, { status: 400 });
  }

  const host = await updateHostPlan(targetHostId, plan);
  if (!host) {
    return NextResponse.json({ error: "ไม่พบ Host ที่ระบุ" }, { status: 404 });
  }

  return NextResponse.json({
    host,
    spotlightDays: SPOTLIGHT_DAYS_BY_PLAN[plan],
    spotlightExpiresAt: host.spotlightExpiresAt ?? null,
    prototypeNotice: "Prototype billing — no real charge",
  });
}
