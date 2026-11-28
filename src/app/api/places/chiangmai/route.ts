import { NextResponse } from "next/server";
import { getChiangMaiOsmPlaces } from "@/lib/osm-places";

export const dynamic = "force-dynamic";

export async function GET() {
  const places = await getChiangMaiOsmPlaces();
  return NextResponse.json({
    places,
    count: places.length,
    source: "OpenStreetMap Overpass API (Free, No Key)",
  });
}
