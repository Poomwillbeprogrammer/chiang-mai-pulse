import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getChiangMaiEnvironment } from "@/lib/environment";
import {
  getStoreStats,
  listHosts,
  listPasses,
  listPulses,
  listTelemetry,
} from "@/lib/store";
import { getChiangMaiTraffic } from "@/lib/traffic";
import { DashboardMetrics, HostDashboardMetrics } from "@/types/domain";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  const viewerRole: DashboardMetrics["viewerRole"] =
    session?.role === "admin"
      ? "admin"
      : session?.role === "host" && session.hostId
        ? "host"
        : "public";

  const [environment, traffic, pulses, hosts, stats, recentEvents, passes] =
    await Promise.all([
      getChiangMaiEnvironment(),
      getChiangMaiTraffic(),
      listPulses(),
      listHosts(),
      viewerRole === "admin" ? getStoreStats() : Promise.resolve(null),
      viewerRole === "admin" ? listTelemetry(12) : Promise.resolve([]),
      viewerRole === "host" ? listPasses() : Promise.resolve([]),
    ]);

  const activePulses = pulses.filter((p) => p.claimedPasses < p.maxPasses).length;

  if (viewerRole === "admin" && stats) {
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

    const costMeter = {
      monthlyBudgetThb: 100,
      estimatedMonthlyCostThb: geminiFlashLiteThb,
      explorerCount,
      costPerExplorerThb: Math.round((geminiFlashLiteThb / explorerCount) * 100) / 100,
      breakdown: {
        lineReplyApiThb: 0,
        vercelAndSupabaseThb: 0,
        geminiFlashLiteThb,
      },
    };

    const verifiedHosts = hosts.filter((h) => h.verified).length;
    const passesClaimed = stats.passesIssuedCount;
    const passesRedeemed = stats.passesRedeemedCount;
    const redemptionRatePct =
      passesClaimed > 0 ? Math.round((passesRedeemed / passesClaimed) * 1000) / 10 : 0;

    const payload: DashboardMetrics = {
      viewerRole: "admin",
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
      costMeter,
      pdpaAudit: {
        gpsRowsStored: 0,
        ramOnlyLookups: stats.ramOnlyLookupsCount,
        recentEvents,
      },
    };
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  }

  if (viewerRole === "host" && session?.hostId) {
    const targetHostId = session.hostId;
    const hostRecord = hosts.find((h) => h.id === targetHostId);
    const hostPulses = pulses.filter((p) => p.hostId === targetHostId);
    const hostPulseIds = new Set(hostPulses.map((p) => p.id));
    const hostPasses = passes.filter((pa) => hostPulseIds.has(pa.pulseId));

    const pulseRows = hostPulses.map((p) => {
      const redeemedPasses = hostPasses.filter(
        (pa) => pa.pulseId === p.id && Boolean(pa.redeemedAt)
      ).length;
      return {
        pulseId: p.id,
        title: p.title,
        district: p.district,
        maxPasses: p.maxPasses,
        claimedPasses: p.claimedPasses,
        remainingPasses: Math.max(0, p.maxPasses - p.claimedPasses),
        redeemedPasses,
      };
    });

    const hostPassesClaimed = Math.max(
      hostPulses.reduce((sum, p) => sum + p.claimedPasses, 0),
      hostPasses.length
    );
    const hostPassesRedeemed = hostPasses.filter((pa) => Boolean(pa.redeemedAt)).length;
    const hostRedemptionRatePct =
      hostPassesClaimed > 0
        ? Math.round((hostPassesRedeemed / hostPassesClaimed) * 1000) / 10
        : 0;

    const hostMetrics: HostDashboardMetrics = {
      hostId: targetHostId,
      hostName: hostRecord?.name ?? session.displayName,
      activePulses: hostPulses.filter((p) => p.claimedPasses < p.maxPasses).length,
      totalPulses: hostPulses.length,
      totalPassesOpen: hostPulses.reduce((sum, p) => sum + p.maxPasses, 0),
      totalPassesRemaining: hostPulses.reduce(
        (sum, p) => sum + Math.max(0, p.maxPasses - p.claimedPasses),
        0
      ),
      passesClaimed: hostPassesClaimed,
      passesRedeemed: hostPassesRedeemed,
      redemptionRatePct: hostRedemptionRatePct,
      pulses: pulseRows,
    };

    const payload: DashboardMetrics = {
      viewerRole: "host",
      environment,
      traffic,
      kpis: {
        activePulses,
      },
      hostMetrics,
    };
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  }

  // Public (unauthenticated): only activePulses count and environment/traffic
  const payload: DashboardMetrics = {
    viewerRole: "public",
    environment,
    traffic,
    kpis: {
      activePulses,
    },
  };
  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
}
