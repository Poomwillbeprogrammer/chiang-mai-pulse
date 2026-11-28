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

    return NextResponse.json({
      supabaseConfigured: true,
      supabaseOk: true,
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
