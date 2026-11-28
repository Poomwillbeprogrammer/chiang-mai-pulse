import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { listHosts, requestHostVerification, updateHostVerification } from "@/lib/store";

export async function GET() {
  const hosts = await listHosts();
  return NextResponse.json({ hosts }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ Admin ก่อนดำเนินการ" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "เฉพาะ Admin เท่านั้นที่สามารถอนุมัติหรือระงับสิทธิ์ Verified Host ได้" },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const hostId = String(body.hostId ?? "").trim();
  if (!hostId || typeof body.verified !== "boolean") {
    return NextResponse.json(
      { error: "กรุณาระบุ hostId และสถานะ verified (true/false)" },
      { status: 400 }
    );
  }

  const host = await updateHostVerification(hostId, body.verified);
  if (!host) {
    return NextResponse.json({ error: "ไม่พบ Host ที่ระบุ" }, { status: 404 });
  }

  return NextResponse.json({ host });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ Host ก่อนส่งคำขอรับรอง" }, { status: 401 });
  }
  if (session.role !== "host" && session.role !== "admin") {
    return NextResponse.json({ error: "เฉพาะ Host หรือ Admin เท่านั้น" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (body.action !== "request_verification") {
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  }

  const targetHostId =
    session.role === "host"
      ? session.hostId ?? ""
      : String(body.hostId ?? "").trim();

  if (!targetHostId) {
    return NextResponse.json({ error: "กรุณาระบุ hostId" }, { status: 400 });
  }

  const host = await requestHostVerification(targetHostId);
  if (!host) {
    return NextResponse.json({ error: "ไม่พบ Host ที่ระบุ" }, { status: 404 });
  }

  return NextResponse.json({
    host,
    message: "ส่งคำขอรับรอง Host เรียบร้อยแล้ว — Admin สามารถอนุมัติได้ทันทีใน Live Dashboard",
  });
}
