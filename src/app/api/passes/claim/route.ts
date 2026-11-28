import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, hashExplorerId } from "@/lib/security";
import { issuePass, logTelemetry } from "@/lib/store";

export async function POST(req: NextRequest) {
  let body: { pulseId?: string; explorerId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const pulseId = body.pulseId?.trim();
  if (!pulseId) {
    return NextResponse.json({ error: "pulseId is required" }, { status: 400 });
  }

  const explorerHash = hashExplorerId(body.explorerId?.trim() || "web-demo-explorer");
  const rate = checkRateLimit(explorerHash, 5, 60 * 60 * 1000);
  if (!rate.allowed) {
    await logTelemetry({
      eventType: "rate_limited",
      explorerHash,
      pulseId,
    });
    return NextResponse.json(
      { error: "Rate limit exceeded (max 5 Pass claims per hour)" },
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
      remainingClaimsThisHour: rate.remaining,
    },
    { status: 201 }
  );
}
