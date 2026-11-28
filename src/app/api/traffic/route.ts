import { NextResponse } from "next/server";
import { getChiangMaiTraffic } from "@/lib/traffic";

export async function GET() {
  const traffic = await getChiangMaiTraffic();
  return NextResponse.json(traffic);
}
