"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshIcon, ShieldCheckIcon, WindIcon } from "@/components/Icons";
import { DashboardMetrics } from "@/types/domain";

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");

  const fetchMetrics = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/metrics", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as DashboardMetrics;
        setMetrics(data);
        setLastUpdated(new Date().toLocaleTimeString("th-TH"));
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
    return <div className="sheet sheet-pad">กำลังโหลด Live Smart City Dashboard...</div>;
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
          <h1 className="page-title">Live Smart City Dashboard</h1>
          <p className="lead" style={{ marginTop: "0.35rem" }}>
            ข้อมูลจริงจากระบบสำหรับวัด Footfall, สภาพอากาศเชียงใหม่, ต้นทุน ≤ 100 THB/เดือน และ PDPA Audit (รีเฟรชทุก 5 วินาที)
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

      {/* Environment & Cost Meter Row */}
      <div className="split-2">
        <section className="sheet sheet-pad">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
            <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <WindIcon />
              <span>Chiang Mai Environment Snapshot</span>
            </h2>
            <span className={metrics.environment.recommendIndoor ? "pill pill-amber" : "pill pill-jade"}>
              {metrics.environment.recommendIndoor ? "Indoor Boost ON" : "Balanced Mode"}
            </span>
          </div>

          <div className="mono" style={{ fontSize: "2.25rem", fontWeight: 700, margin: "0.85rem 0 0.35rem" }}>
            {metrics.environment.pm25} µg/m³
          </div>
          <div style={{ fontSize: "0.88rem", color: "var(--ink-2)" }}>
            {metrics.environment.recommendIndoor
              ? "ค่าฝุ่นสูงกว่าเกณฑ์ 37.5 µg/m³ — ระบบจัดอันดับ Pulse ในร่มขึ้นก่อนอัตโนมัติ"
              : "สภาพอากาศดี — แนะนำทั้งกิจกรรมในร่มและกลางแจ้งอย่างสมดุล"}
          </div>
          <div className="muted" style={{ fontSize: "0.78rem", marginTop: "0.75rem", paddingTop: "0.65rem", borderTop: "1px solid var(--rule)" }}>
            AQI: {metrics.environment.aqiCategory} • {metrics.environment.source}
          </div>
        </section>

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
                <td style={{ paddingLeft: 0 }}>LINE Reply API (Free & Unlimited)</td>
                <td className="num-col" style={{ paddingRight: 0 }}>{metrics.costMeter.breakdown.lineReplyApiThb} THB</td>
              </tr>
              <tr>
                <td style={{ paddingLeft: 0 }}>Vercel + Supabase Free Tier</td>
                <td className="num-col" style={{ paddingRight: 0 }}>{metrics.costMeter.breakdown.vercelAndSupabaseThb} THB</td>
              </tr>
              <tr>
                <td style={{ paddingLeft: 0 }}>Gemini 2.5 Flash-Lite (15m cache)</td>
                <td className="num-col" style={{ paddingRight: 0 }}>{metrics.costMeter.breakdown.geminiFlashLiteThb} THB</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>

      {/* PDPA & Cyber Trust Audit Table */}
      <section className="ledger">
        <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
          <div>
            <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <ShieldCheckIcon />
              <span>PDPA & Cyber Trust Audit Log</span>
            </h2>
            <div className="muted" style={{ fontSize: "0.84rem", marginTop: "0.2rem" }}>
              พิกัด GPS ถูกใช้คำนวณใน RAM แล้วลบทิ้งทันที (RAM-Only Lookups:{" "}
              <span className="mono">{metrics.pdpaAudit.ramOnlyLookups}</span>)
            </div>
          </div>

          <span className="pill pill-jade mono" style={{ fontSize: "0.86rem", padding: "0.35rem 0.75rem" }}>
            GPS Rows Stored in DB: {metrics.pdpaAudit.gpsRowsStored}
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Event Type</th>
                <th>Explorer Hash (Salted)</th>
                <th>GPS Persisted</th>
                <th className="num-col">Time</th>
              </tr>
            </thead>
            <tbody>
              {metrics.pdpaAudit.recentEvents.map((ev) => (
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
  );
}
