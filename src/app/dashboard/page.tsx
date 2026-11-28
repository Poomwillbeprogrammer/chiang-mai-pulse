"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { RefreshIcon, ShieldCheckIcon } from "@/components/Icons";
import type { OsmPlace } from "@/lib/osm-places";
import { DashboardMetrics, Pulse } from "@/types/domain";

const ChiangMaiPmMap = dynamic(() => import("@/components/ChiangMaiPmMap"), {
  ssr: false,
  loading: () => <div className="sheet sheet-pad">กำลังโหลดแผนที่ PM2.5 เชียงใหม่...</div>,
});

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const [osmPlaces, setOsmPlaces] = useState<OsmPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");

  const fetchMetrics = useCallback(async () => {
    try {
      const [mRes, pRes, oRes] = await Promise.all([
        fetch("/api/dashboard/metrics", { cache: "no-store" }),
        fetch("/api/pulses", { cache: "no-store" }),
        fetch("/api/places/chiangmai", { cache: "no-store" }),
      ]);
      if (mRes.ok) {
        const data = (await mRes.json()) as DashboardMetrics;
        setMetrics(data);
        setLastUpdated(new Date().toLocaleTimeString("th-TH"));
      }
      if (pRes.ok) {
        const pData = await pRes.json();
        setPulses(pData.pulses ?? []);
      }
      if (oRes.ok) {
        const oData = await oRes.json();
        setOsmPlaces(oData.places ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMetrics();
    const timer = setInterval(fetchMetrics, 5000);
    return () => clearInterval(timer);
  }, [fetchMetrics]);

  if (loading && !metrics) {
    return <div className="sheet sheet-pad">กำลังโหลด Painaidee_CNX Live Dashboard...</div>;
  }

  if (!metrics) {
    return <div className="notice notice-crimson">ไม่สามารถโหลดข้อมูล Dashboard ได้</div>;
  }

  const budgetPct = Math.min(
    100,
    Math.round((metrics.costMeter.estimatedMonthlyCostThb / metrics.costMeter.monthlyBudgetThb) * 100)
  );

  return (
    <div style={{ display: "grid", gap: "1.35rem" }}>
      <section style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem", borderBottom: "1px solid var(--rule)", paddingBottom: "1rem" }}>
        <div>
          <h1 className="page-title">Painaidee_CNX Live Dashboard</h1>
          <p className="lead" style={{ marginTop: "0.35rem" }}>
            แผนที่ PM2.5 เชียงใหม่แบบเรียลไทม์, ยอด Footfall จริง, ต้นทุน ≤ 100 THB/เดือน และ PDPA Zero-GPS Audit (รีเฟรชทุก 5 วินาที)
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <span className="mono muted" style={{ fontSize: "0.8rem" }}>
            อัปเดต {lastUpdated || "เมื่อสักครู่"}
          </span>
          <button type="button" className="btn btn-outline btn-sm" onClick={fetchMetrics}>
            <RefreshIcon />
            <span>รีเฟรชทันที</span>
          </button>
        </div>
      </section>

      {/* 4-Cell Ruled KPI Strip */}
      <section className="kpi-strip" aria-label="Key Performance Indicators">
        <div className="kpi-cell">
          <div className="kpi-label">Active Pulses</div>
          <div className="kpi-value num">{metrics.kpis.activePulses}</div>
          <div className="kpi-sub">Verified Hosts: {metrics.kpis.verifiedHosts}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Passes Claimed</div>
          <div className="kpi-value num">{metrics.kpis.passesClaimed}</div>
          <div className="kpi-sub">HMAC-SHA256 Single-Use</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Passes Redeemed (Footfall)</div>
          <div className="kpi-value num" style={{ color: "var(--jade)" }}>
            {metrics.kpis.passesRedeemed}
          </div>
          <div className="kpi-sub num-sans">Conversion: {metrics.kpis.redemptionRatePct}%</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Scams Blocked (Cyber)</div>
          <div className="kpi-value num" style={{ color: "var(--terracotta)" }}>
            {metrics.kpis.scamsBlocked}
          </div>
          <div className="kpi-sub">Verified Host + Anti-Scam</div>
        </div>
      </section>

      {/* Hero Map: Live Chiang Mai PM2.5 Map + Dust Particle Canvas */}
      <ChiangMaiPmMap environment={metrics.environment} pulses={pulses} osmPlaces={osmPlaces} />

      {/* Bottom 2-Column Row: Cost Meter & PDPA Audit Log */}
      <div className="split-2">
        <section className="sheet sheet-pad">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
            <h2 className="section-title">Cost Meter (Twist C ≤ 100 THB/mo)</h2>
            <span className="pill pill-jade mono">
              {metrics.costMeter.costPerExplorerThb} THB / Explorer
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem", margin: "0.8rem 0 0.55rem" }}>
            <span className="mono" style={{ fontSize: "2rem", fontWeight: 700 }}>
              {metrics.costMeter.estimatedMonthlyCostThb}
            </span>
            <span className="mono muted" style={{ fontSize: "0.95rem" }}>
              / {metrics.costMeter.monthlyBudgetThb} THB per month ({metrics.costMeter.explorerCount} Explorers)
            </span>
          </div>

          <div className="meter-track" role="progressbar" aria-valuenow={budgetPct} aria-valuemin={0} aria-valuemax={100}>
            <div className="meter-fill" style={{ transform: `scaleX(${budgetPct / 100})` }} />
          </div>

          <table className="data-table" style={{ marginTop: "0.85rem" }}>
            <tbody>
              <tr>
                <td style={{ paddingLeft: 0 }}>LINE Reply API (Free &amp; Unlimited)</td>
                <td className="num-col" style={{ paddingRight: 0 }}>{metrics.costMeter.breakdown.lineReplyApiThb} THB</td>
              </tr>
              <tr>
                <td style={{ paddingLeft: 0 }}>Vercel + Supabase Free Tier</td>
                <td className="num-col" style={{ paddingRight: 0 }}>{metrics.costMeter.breakdown.vercelAndSupabaseThb} THB</td>
              </tr>
              <tr>
                <td style={{ paddingLeft: 0 }}>Groq / Gemini AI + Open-Meteo + OSM Map</td>
                <td className="num-col" style={{ paddingRight: 0 }}>{metrics.costMeter.breakdown.geminiFlashLiteThb} THB</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="ledger">
          <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
            <div>
              <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <ShieldCheckIcon />
                <span>PDPA &amp; Cyber Audit Log</span>
              </h2>
              <div className="muted" style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>
                RAM-Only Lookups: <span className="mono">{metrics.pdpaAudit.ramOnlyLookups}</span>
              </div>
            </div>

            <span className="pill pill-jade mono" style={{ fontSize: "0.82rem", padding: "0.3rem 0.65rem" }}>
              GPS Rows Stored: {metrics.pdpaAudit.gpsRowsStored}
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Explorer Hash</th>
                  <th>GPS</th>
                  <th className="num-col">Time</th>
                </tr>
              </thead>
              <tbody>
                {metrics.pdpaAudit.recentEvents.slice(0, 6).map((ev) => (
                  <tr key={ev.id}>
                    <td>
                      <span className={ev.eventType === "scam_blocked" || ev.eventType === "rate_limited" ? "pill pill-crimson" : "pill"}>
                        {ev.eventType}
                      </span>
                    </td>
                    <td className="mono muted">{ev.explorerHash ?? "—"}</td>
                    <td>
                      <span className="pill pill-jade mono">
                        {String(ev.gpsPersisted)}
                      </span>
                    </td>
                    <td className="num-col muted">
                      {new Date(ev.createdAt).toLocaleTimeString("th-TH")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
