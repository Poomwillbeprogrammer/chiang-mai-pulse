import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function GET() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const key = serviceKey || anonKey;

  if (!rawUrl || !key) {
    return NextResponse.json({
      supabaseConfigured: false,
      hasUrl: Boolean(rawUrl),
      hasKey: Boolean(key),
      mode: "in-memory-fallback",
    });
  }

  let url = rawUrl;
  try {
    url = new URL(rawUrl).origin;
  } catch {
    // keep rawUrl to surface error
  }

  try {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { count, error } = await sb
      .from("passes")
      .select("id", { count: "exact", head: true });

    if (error) {
      return NextResponse.json({
        supabaseConfigured: true,
        supabaseOk: false,
        hostname: (() => { try { return new URL(url).hostname; } catch { return "invalid-url"; } })(),
        keyPrefix: key.slice(0, 14),
        error: error.message || JSON.stringify(error),
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }

    const testId = `health-${Date.now()}`;
    const { error: insertErr } = await sb.from("passes").insert({
      id: testId,
      pulse_id: "pulse-baan-kang-wat",
      explorer_hash: "healthcheck00000",
      signature: `HC${Date.now().toString().slice(-10)}`,
      issued_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 60000).toISOString(),
    });
    if (!insertErr) {
      await sb.from("passes").delete().eq("id", testId);
    }

    return NextResponse.json({
      supabaseConfigured: true,
      supabaseOk: true,
      insertOk: !insertErr,
      insertError: insertErr ? `${insertErr.code}: ${insertErr.message}` : null,
      keyPrefix: key.slice(0, 14),
      passesRowCount: count ?? 0,
    });
  } catch (err) {
    return NextResponse.json({
      supabaseConfigured: true,
      supabaseOk: false,
      error: err instanceof Error ? err.message : "Unknown error",
    });
  }
}
