import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { checkRateLimit, hashExplorerId } from "@/lib/security";
import { findActiveOrRedeemedPass, getPulseById, issuePass, logTelemetry } from "@/lib/store";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      {
        error: "กรุณาเข้าสู่ระบบก่อนรับ Pass เพื่อป้องกันการปั๊มสิทธิ์",
        code: "AUTH_REQUIRED",
      },
      { status: 401 }
    );
  }

  let body: { pulseId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const pulseId = body.pulseId?.trim();
  if (!pulseId) {
    return NextResponse.json({ error: "pulseId is required" }, { status: 400 });
  }

  // Bind explorerHash strictly to the server-signed session identity
  const sessionIdentity = session.hostId
    ? `host:${session.hostId}`
    : `user:${session.username}`;
  const explorerHash = hashExplorerId(sessionIdentity);

  // If this account already holds an active or redeemed Pass for this Pulse, handle before rate-limit
  const existing = await findActiveOrRedeemedPass(pulseId, explorerHash);
  if (existing?.status === "redeemed") {
    return NextResponse.json(
      { error: "บัญชีนี้ใช้สิทธิ์ Pass ของพิกัดลับนี้ไปแล้ว (จำกัด 1 สิทธิ์ต่อบัญชี)" },
      { status: 409 }
    );
  }
  if (existing?.status === "active") {
    const pulse = await getPulseById(pulseId);
    return NextResponse.json(
      {
        pass: existing.pass,
        pulse,
        alreadyClaimed: true,
      },
      { status: 200 }
    );
  }

  const rate = checkRateLimit(explorerHash, 5, 60 * 60 * 1000);
  if (!rate.allowed) {
    await logTelemetry({
      eventType: "rate_limited",
      explorerHash,
      pulseId,
    });
    return NextResponse.json(
      { error: "คุณรับ Pass ครบ 5 สิทธิ์ต่อชั่วโมงแล้ว กรุณาลองใหม่ภายหลัง" },
      { status: 429 }
    );
  }

  const result = await issuePass(pulseId, explorerHash, 4);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(
    {
      pass: result.pass,
      pulse: result.pulse,
      alreadyClaimed: Boolean(result.alreadyClaimed),
      remainingClaimsThisHour: rate.remaining,
    },
    { status: 201 }
  );
}
