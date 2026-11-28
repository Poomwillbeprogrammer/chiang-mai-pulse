import { NextRequest, NextResponse } from "next/server";
import { parseExplorerIntent } from "@/lib/ai-matcher";

export async function POST(req: NextRequest) {
  let body: { query?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const query = typeof body.query === "string" ? body.query.trim() : "";
  if (!query) {
    return NextResponse.json({
      district: null,
      vibe: null,
      durationHours: null,
      preferIndoor: null,
    });
  }

  const intent = await parseExplorerIntent(query);

  return NextResponse.json({
    district: intent.district ?? null,
    vibe: intent.vibe ?? null,
    durationHours: intent.durationHours ?? null,
    preferIndoor: intent.preferIndoor ?? null,
  });
}
