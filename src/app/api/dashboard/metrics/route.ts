import { NextResponse } from "next/server";
import { getChiangMaiEnvironment } from "@/lib/environment";
import { getStoreStats, listHosts, listPulses, listTelemetry } from "@/lib/store";
import { getChiangMaiTraffic } from "@/lib/traffic";
import { DashboardMetrics } from "@/types/domain";

export const dynamic = "force-dynamic";

export async function GET() {
  const [environment, traffic, pulses, hosts, stats, recentEvents] = await Promise.all([
    getChiangMaiEnvironment(),
    getChiangMaiTraffic(),
    listPulses(),
    listHosts(),
    getStoreStats(),
    listTelemetry(12),
  ]);

  const activePulses = pulses.filter((p) => p.claimedPasses < p.maxPasses).length;
  const verifiedHosts = hosts.filter((h) => h.verified).length;
  const passesClaimed = stats.passesIssuedCount;
  const passesRedeemed = stats.passesRedeemedCount;
  const redemptionRatePct =
    passesClaimed > 0 ? Math.round((passesRedeemed / passesClaimed) * 1000) / 10 : 0;

  // Twist C Cost Model for 100 Explorers/month:
  // LINE Reply API = 0 THB, Vercel/Supabase Free Tier = 0 THB, Open-Meteo + OSM = 0 THB.
  // When GROQ_API_KEY is configured, Groq Free Tier makes LLM cost 0 THB/month!
  const usingGroqFree = Boolean(process.env.GROQ_API_KEY?.trim());
  const baseMonthlyLlmThb = usingGroqFree ? 0 : 14.5;
  const extraTokenThb = usingGroqFree
    ? 0
    : Math.round((stats.totalLlmTokens / 1_000_000) * 15 * 100) / 100;
  const geminiFlashLiteThb = Math.round((baseMonthlyLlmThb + extraTokenThb) * 10) / 10;
  const explorerCount = 100;

  const payload: DashboardMetrics = {
    environment,
    traffic,
    kpis: {
      activePulses,
      verifiedHosts,
      passesClaimed,
      passesRedeemed,
      redemptionRatePct,
      scamsBlocked: stats.scamsBlockedCount,
    },
    costMeter: {
      monthlyBudgetThb: 100,
      estimatedMonthlyCostThb: geminiFlashLiteThb,
      explorerCount,
      costPerExplorerThb: Math.round((geminiFlashLiteThb / explorerCount) * 100) / 100,
      breakdown: {
        lineReplyApiThb: 0,
        vercelAndSupabaseThb: 0,
        geminiFlashLiteThb,
      },
    },
    pdpaAudit: {
      gpsRowsStored: 0,
      ramOnlyLookups: stats.ramOnlyLookupsCount,
      recentEvents,
    },
  };

  return NextResponse.json(payload);
}
