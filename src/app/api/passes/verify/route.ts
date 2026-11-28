import { NextRequest, NextResponse } from "next/server";
import { verifyPassSignature } from "@/lib/security";
import { getPassBySignature, getPulseById, redeemPass } from "@/lib/store";

export async function POST(req: NextRequest) {
  let body: { passCode?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ valid: false, reason: "Invalid JSON body" }, { status: 400 });
  }

  const passCode = body.passCode?.trim().toUpperCase();
  if (!passCode) {
    return NextResponse.json(
      { valid: false, reason: "กรุณากรอกรหัส Pass 12 หลัก" },
      { status: 400 }
    );
  }

  const pass = await getPassBySignature(passCode);
  if (!pass) {
    return NextResponse.json(
      { valid: false, reason: "ไม่พบรหัส Pass นี้ในระบบ" },
      { status: 404 }
    );
  }

  if (pass.redeemedAt) {
    return NextResponse.json(
      {
        valid: false,
        reason: "Pass นี้ถูกใช้ไปแล้ว (ป้องกันการใช้ซ้ำ)",
        redeemedAt: pass.redeemedAt,
      },
      { status: 409 }
    );
  }

  if (new Date(pass.expiresAt).getTime() < Date.now()) {
    return NextResponse.json(
      { valid: false, reason: "Pass หมดอายุแล้ว" },
      { status: 410 }
    );
  }

  const signatureOk = verifyPassSignature(
    pass.pulseId,
    pass.explorerHash,
    pass.expiresAt,
    pass.signature
  );
  if (!signatureOk) {
    return NextResponse.json(
      { valid: false, reason: "ลายเซ็น HMAC ของ Pass ไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const redeemed = await redeemPass(pass.signature);
  if (!redeemed) {
    return NextResponse.json(
      { valid: false, reason: "Pass นี้ถูกใช้ไปแล้ว" },
      { status: 409 }
    );
  }

  const pulse = await getPulseById(redeemed.pulseId);

  return NextResponse.json({
    valid: true,
    pass: {
      id: redeemed.id,
      signature: redeemed.signature,
      redeemedAt: redeemed.redeemedAt,
    },
    pulse: pulse
      ? {
          id: pulse.id,
          title: pulse.title,
          passPerk: pulse.passPerk,
          district: pulse.district,
        }
      : null,
  });
}
