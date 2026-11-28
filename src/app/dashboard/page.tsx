"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRightIcon, RefreshIcon, ShieldCheckIcon, StoreIcon } from "@/components/Icons";
import type { OsmPlace } from "@/lib/osm-places";
import { DashboardMetrics, Host, Pulse, SessionUser } from "@/types/domain";

const ChiangMaiPmMap = dynamic(() => import("@/components/ChiangMaiPmMap"), {
  ssr: false,
  loading: () => <div className="sheet sheet-pad">กำลังโหลดแผนที่ PM2.5 เชียงใหม่...</div>,
});

const PLAN_LABEL: Record<string, string> = {
  free: "Free",
  pro: "Pro",
  city_partner: "City Partner",
};

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const [hosts, setHosts] = useState<Host[]>([]);
  const [osmPlaces, setOsmPlaces] = useState<OsmPlace[]>([]);
  const [session, setSession] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");
  const [updatingHostId, setUpdatingHostId] = useState<string | null>(null);
  const [queueMessage, setQueueMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchMetrics = useCallback(async () => {
    try {
      const [mRes, pRes, oRes, meRes] = await Promise.all([
        fetch("/api/dashboard/metrics", { cache: "no-store" }),
        fetch("/api/pulses", { cache: "no-store" }),
        fetch("/api/places/chiangmai", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      if (mRes.ok) {
        const data = (await mRes.json()) as DashboardMetrics;
        setMetrics(data);
        setLastUpdated(new Date().toLocaleTimeString("th-TH"));
      }
      if (pRes.ok) {
        const pData = await pRes.json();
        setPulses(pData.pulses ?? []);
        setHosts(pData.hosts ?? []);
      }
      if (oRes.ok) {
        const oData = await oRes.json();
        setOsmPlaces(oData.places ?? []);
      }
      if (meRes.ok) {
        const meData = await meRes.json();
        setSession(meData.authenticated ? (meData.user as SessionUser) : null);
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

  useEffect(() => {
    const handler = () => {
      fetchMetrics();
    };
    window.addEventListener("painaidee-auth-change", handler);
    return () => window.removeEventListener("painaidee-auth-change", handler);
  }, [fetchMetrics]);

  async function handleToggleHostVerification(host: Host) {
    setUpdatingHostId(host.id);
    setQueueMessage(null);
    try {
      const nextVerified = !host.verified;
      const res = await fetch("/api/hosts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hostId: host.id, verified: nextVerified }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQueueMessage({ ok: false, text: data.error ?? "ไม่สามารถอัปเดตสถานะ Host ได้" });
        return;
      }
      setHosts((prev) => prev.map((h) => (h.id === host.id ? (data.host as Host) : h)));
      setQueueMessage({
        ok: true,
        text: nextVerified
          ? `อนุมัติ Verified ให้ "${host.name}" เรียบร้อยแล้ว`
          : `ระงับสิทธิ์ Verified ของ "${host.name}" เรียบร้อยแล้ว`,
      });
      fetchMetrics();
    } catch {
      setQueueMessage({ ok: false, text: "ไม่สามารถเชื่อมต่อ API ได้" });
    } finally {
      setUpdatingHostId(null);
    }
  }

  if (loading && !metrics) {
    return <div className="sheet sheet-pad">กำลังโหลด Painaidee_CNX แดชบอร์ดเรียลไทม์...</div>;
  }

  if (!metrics) {
    return <div className="notice notice-crimson">ไม่สามารถโหลดข้อมูล Dashboard ได้</div>;
  }

  const budgetPct = Math.min(
    100,
    Math.round((metrics.costMeter.estimatedMonthlyCostThb / metrics.costMeter.monthlyBudgetThb) * 100)
  );

  const isAdmin = session?.role === "admin";

  const sortedHosts = [...hosts].sort((a, b) => {
    const score = (h: Host) => {
      if (!h.verified && h.verificationRequested) return 0;
      if (!h.verified) return 1;
      return 2;
    };
    const diff = score(a) - score(b);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });

  const pendingVerificationCount = hosts.filter((h) => !h.verified && h.verificationRequested).length;

  return (
    <div style={{ display: "grid", gap: "1.35rem" }}>
      <section style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem", borderBottom: "1px solid var(--rule)", paddingBottom: "1rem" }}>
        <div>
          <h1 className="page-title">Painaidee_CNX แดชบอร์ดเรียลไทม์</h1>
          <p className="lead" style={{ marginTop: "0.35rem" }}>
            แผนที่ PM2.5 เชียงใหม่แบบเรียลไทม์, ยอด Footfall จริง, ต้นทุน ≤ 100 THB/เดือน และระบบกำกับดูแล PDPA (รีเฟรชทุก 5 วินาที)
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
          <div className="kpi-label">พิกัดลับที่เปิดรับอยู่</div>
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

      {/* Hero Map: Live Chiang Mai PM2.5 + Crowd Density Map */}
      <ChiangMaiPmMap
        environment={metrics.environment}
        traffic={metrics.traffic}
        pulses={pulses}
        osmPlaces={osmPlaces}
      />

      {/* Bottom 2-Column Row: Cost Meter & PDPA Audit Log (Admin-only) */}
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
                <td style={{ paddingLeft: 0 }}>Groq / Gemini AI + Open-Meteo + Traffic</td>
                <td className="num-col" style={{ paddingRight: 0 }}>{metrics.costMeter.breakdown.geminiFlashLiteThb} THB</td>
              </tr>
            </tbody>
          </table>
        </section>

        {isAdmin ? (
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
        ) : (
          <section className="sheet sheet-pad" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "1rem" }}>
            <div style={{ display: "grid", gap: "0.55rem" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <ShieldCheckIcon />
                  <span>ส่วนกำกับดูแลเฉพาะ Admin</span>
                </h2>
                <span className="pill pill-jade mono">GPS Rows Stored: 0</span>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
                เข้าสู่ระบบ Admin เพื่อดู PDPA Audit Log และจัดการรับรอง Host
              </p>
              <p className="muted" style={{ margin: 0, fontSize: "0.82rem" }}>
                บันทึกเหตุการณ์ความปลอดภัย (Explorer Hash, Anti-Scam, Rate Limit) และคิวอนุมัติ Verified Host ถูกจำกัดสิทธิ์เฉพาะ Chiang Mai City Admin เท่านั้น
              </p>
            </div>

            <div>
              <Link href="/login?next=/dashboard" className="btn btn-primary">
                <span>เข้าสู่ระบบ Admin</span>
                <ArrowRightIcon />
              </Link>
            </div>
          </section>
        )}
      </div>

      {/* Admin-only Host Verification Queue */}
      {isAdmin && (
        <section className="ledger">
          <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
            <div>
              <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <StoreIcon />
                <span>Admin Host Verification Queue ({hosts.length})</span>
              </h2>
              <div className="muted" style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>
                อนุมัติหรือระงับสิทธิ์ Verified Host แบบเรียลไทม์ — มีผลต่อ Verified Host Gate ทันที
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              {pendingVerificationCount > 0 && (
                <span className="pill pill-amber mono">
                  รอรับรอง: {pendingVerificationCount}
                </span>
              )}
              <span className="pill pill-jade mono">
                Verified: {hosts.filter((h) => h.verified).length}/{hosts.length}
              </span>
            </div>
          </div>

          {queueMessage && (
            <div style={{ padding: "0 1.25rem 0.75rem" }}>
              <div className={`notice ${queueMessage.ok ? "notice-jade" : "notice-crimson"}`}>
                {queueMessage.text}
              </div>
            </div>
          )}

          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Host</th>
                  <th>ย่าน</th>
                  <th>แพ็กเกจ</th>
                  <th>สถานะรับรอง</th>
                  <th className="num-col">จัดการสิทธิ์</th>
                </tr>
              </thead>
              <tbody>
                {sortedHosts.map((host) => {
                  const busy = updatingHostId === host.id;
                  return (
                    <tr key={host.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{host.name}</div>
                        <div className="mono muted" style={{ fontSize: "0.74rem" }}>{host.id}</div>
                      </td>
                      <td>{host.district}</td>
                      <td>
                        <span className={`pill ${host.plan === "city_partner" ? "pill-terracotta" : host.plan === "pro" ? "pill-jade" : ""}`}>
                          {PLAN_LABEL[host.plan ?? "free"] ?? "Free"}
                        </span>
                      </td>
                      <td>
                        {host.verified ? (
                          <span className="pill pill-jade">Verified</span>
                        ) : host.verificationRequested ? (
                          <span className="pill pill-amber">รอรับรอง (Requested)</span>
                        ) : (
                          <span className="pill pill-crimson">Unverified</span>
                        )}
                      </td>
                      <td className="num-col">
                        <button
                          type="button"
                          className={`btn btn-sm ${host.verified ? "btn-outline" : "btn-jade"}`}
                          disabled={busy}
                          onClick={() => handleToggleHostVerification(host)}
                        >
                          {busy
                            ? "กำลังบันทึก..."
                            : host.verified
                              ? "ระงับสิทธิ์"
                              : "อนุมัติ Verified"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
