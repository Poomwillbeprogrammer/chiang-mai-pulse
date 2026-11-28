import { NextRequest, NextResponse } from "next/server";
import {
  authenticateCredentials,
  getSessionCookieOptions,
  registerExplorerAccount,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const mode = body.mode === "register" ? "register" : "login";
  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");
  const displayName = typeof body.displayName === "string" ? body.displayName : undefined;

  if (!username || !password) {
    return NextResponse.json(
      { error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน" },
      { status: 400 }
    );
  }

  let user;
  if (mode === "register") {
    const reg = registerExplorerAccount(username, password, displayName);
    if ("error" in reg) {
      return NextResponse.json({ error: reg.error }, { status: reg.status });
    }
    user = reg.user;
  } else {
    user = authenticateCredentials(username, password);
    if (!user) {
      return NextResponse.json(
        { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" },
        { status: 401 }
      );
    }
  }

  const token = await signSessionToken(user);
  const res = NextResponse.json({ user });
  res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return res;
}
