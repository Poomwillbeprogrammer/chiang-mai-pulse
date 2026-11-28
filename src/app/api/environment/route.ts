import { NextResponse } from "next/server";
import { getChiangMaiEnvironment } from "@/lib/environment";

export async function GET() {
  const env = await getChiangMaiEnvironment();
  return NextResponse.json(env);
}
