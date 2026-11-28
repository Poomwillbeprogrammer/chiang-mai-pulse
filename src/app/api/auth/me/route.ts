import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getHostById } from "@/lib/store";

export async function GET(req: NextRequest) {
  const user = await getSessionFromRequest(req);
  if (!user) {
    return NextResponse.json(
      { authenticated: false, user: null, host: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const host = user.hostId ? await getHostById(user.hostId) : null;
  return NextResponse.json(
    { authenticated: true, user, host },
    { headers: { "Cache-Control": "no-store" } }
  );
}
