import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const key = serviceKey || anonKey;

  if (!url || !key) {
    return NextResponse.json({
      supabaseConfigured: false,
      hasUrl: Boolean(url),
      hasKey: Boolean(key),
      mode: "in-memory-fallback",
    });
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
        keyPrefix: key.slice(0, 14),
        error: error.message,
        code: error.code,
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
