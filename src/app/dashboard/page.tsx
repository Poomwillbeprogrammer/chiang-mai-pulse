"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRightIcon, RefreshIcon, ShieldCheckIcon, StoreIcon, WindIcon } from "@/components/Icons";
import type { OsmPlace } from "@/lib/osm-places";
import { DashboardMetrics, Host, Pulse } from "@/types/domain";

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
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apiWarning, setApiWarning] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState("");
  const [updatingHostId, setUpdatingHostId] = useState<string | null>(null);
  const [queueMessage, setQueueMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmVerifyHost, setConfirmVerifyHost] = useState<Host | null>(null);

  const fetchMetrics = useCallback(async () => {
    setRefreshing(true);
    try {
      const [mRes, pRes, oRes] = await Promise.all([
        fetch("/api/dashboard/metrics", { cache: "no-store" }),
        fetch("/api/pulses", { cache: "no-store" }),
        fetch("/api/places/chiangmai", { cache: "no-store" }),
      ]);
      const failed: string[] = [];
      if (mRes.ok) {
        const data = (await mRes.json()) as DashboardMetrics;
        setMetrics(data);
        setLastUpdated(new Date().toLocaleTimeString("th-TH"));
      } else {
        failed.push("metrics");
      }
      if (pRes.ok) {
        const pData = await pRes.json();
        setPulses(pData.pulses ?? []);
        setHosts(pData.hosts ?? []);
      } else {
        failed.push("pulses");
      }
      if (oRes.ok) {
        const oData = await oRes.json();
        setOsmPlaces(oData.places ?? []);
      } else {
        failed.push("places");
      }
      setApiWarning(failed.length > 0 ? `ข้อมูลบางส่วนอัปเดตไม่สำเร็จ (${failed.join(", ")})` : null);
    } catch {
      setApiWarning("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่ออัปเดตข้อมูลล่าสุดได้");
    } finally {
      setLoading(false);
      setRefreshing(false);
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

  function handleToggleHostVerification(host: Host) {
    setConfirmVerifyHost(host);
  }

  async function executeToggleHostVerification(host: Host) {
    setConfirmVerifyHost(null);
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

  const costMeter = metrics.costMeter;
  const budgetPct = costMeter
    ? Math.min(100, Math.round((costMeter.estimatedMonthlyCostThb / costMeter.monthlyBudgetThb) * 100))
    : 0;

  const isAdmin = metrics.viewerRole === "admin";
  const isHost = metrics.viewerRole === "host" && Boolean(metrics.hostMetrics);
  const hostMetrics = metrics.hostMetrics;
  const pdpaAudit = metrics.pdpaAudit;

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
            {isAdmin
              ? "ภาพรวมทั้งเมืองเชียงใหม่ ยอดเช็กอินจริง ต้นทุนระบบ ความปลอดภัย PDPA และคิวรับรองร้านค้า"
              : isHost && hostMetrics
                ? `ภาพรวมพิกัดลับและยอด Pass ของร้าน ${hostMetrics.hostName}`
                : "ภาพรวมพิกัดลับในเชียงใหม่และสภาพอากาศ PM2.5 แบบเรียลไทม์"}
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          {isAdmin && <span className="pill pill-terracotta">โหมด Admin</span>}
          {isHost && <span className="pill pill-jade">โหมดร้านค้า (Host)</span>}
          <span className="mono muted" style={{ fontSize: "0.8rem" }}>
            อัปเดต {lastUpdated || "เมื่อสักครู่"}
          </span>
          <button type="button" className="btn btn-outline btn-sm" onClick={fetchMetrics} disabled={refreshing}>
            <RefreshIcon />
            <span>{refreshing ? "กำลังรีเฟรช..." : "รีเฟรชทันที"}</span>
          </button>
        </div>
      </section>

      {apiWarning && (
        <div className="notice notice-crimson" style={{ marginTop: 0 }}>
          {apiWarning}
        </div>
      )}

      {/* Role-Aware KPI Strip */}
      {isAdmin ? (
        <section className="kpi-strip" aria-label="ตัวชี้วัดหลักสำหรับ Admin">
          <div className="kpi-cell">
            <div className="kpi-label">พิกัดลับที่เปิดรับอยู่</div>
            <div className="kpi-value num">{metrics.kpis.activePulses}</div>
            <div className="kpi-sub">จุดในเชียงใหม่</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Pass ที่ถูกขอรับ</div>
            <div className="kpi-value num">{metrics.kpis.passesClaimed ?? 0}</div>
            <div className="kpi-sub">สิทธิ์ใช้ได้ครั้งเดียว</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">เช็กอินจริง (Footfall)</div>
            <div className="kpi-value num" style={{ color: "var(--jade)" }}>
              {metrics.kpis.passesRedeemed ?? 0}
            </div>
            <div className="kpi-sub num-sans">อัตราใช้สิทธิ์: {metrics.kpis.redemptionRatePct ?? 0}%</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">สกัดสแปม / ไม่ผ่านเกณฑ์</div>
            <div className="kpi-value num" style={{ color: "var(--terracotta)" }}>
              {metrics.kpis.scamsBlocked ?? 0}
            </div>
            <div className="kpi-sub">ระบบคัดกรองอัตโนมัติ</div>
          </div>
        </section>
      ) : isHost && hostMetrics ? (
        <section className="kpi-strip kpi-strip-3" aria-label="ตัวชี้วัดของร้านค้า">
          <div className="kpi-cell">
            <div className="kpi-label">พิกัดลับของร้านคุณที่เปิดรับอยู่</div>
            <div className="kpi-value num">{hostMetrics.activePulses}</div>
            <div className="kpi-sub">
              จากทั้งหมด {hostMetrics.totalPulses} พิกัดลับของร้าน (ภาพรวมเชียงใหม่ {metrics.kpis.activePulses} จุด)
            </div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Pass ที่เปิดรับทั้งหมด</div>
            <div className="kpi-value num">{hostMetrics.totalPassesOpen}</div>
            <div className="kpi-sub num-sans">
              คงเหลือให้ Explorer กดรับอีก {hostMetrics.totalPassesRemaining} สิทธิ์
            </div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Pass ที่ถูกขอรับ / ใช้ไปแล้ว</div>
            <div className="kpi-value num" style={{ color: "var(--jade)" }}>
              {hostMetrics.passesRedeemed}
              <span className="muted" style={{ fontSize: "1rem", fontWeight: 600 }}>
                {" "}
                / {hostMetrics.passesClaimed} ขอรับ
              </span>
            </div>
            <div className="kpi-sub num-sans">
              เช็กอินใช้สิทธิ์แล้ว {hostMetrics.passesRedeemed} ครั้ง (อัตราใช้สิทธิ์ {hostMetrics.redemptionRatePct}%)
            </div>
          </div>
        </section>
      ) : (
        <section className="kpi-strip kpi-strip-single" aria-label="ตัวชี้วัดสาธารณะ">
          <div
            className="kpi-cell"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.9rem",
            }}
          >
            <div>
              <div className="kpi-label">พิกัดลับที่เปิดรับอยู่</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "0.55rem", flexWrap: "wrap" }}>
                <div className="kpi-value num">{metrics.kpis.activePulses}</div>
                <span className="muted" style={{ fontSize: "0.9rem", fontWeight: 600 }}>
                  จุดในเชียงใหม่
                </span>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
              <span className="muted" style={{ fontSize: "0.84rem" }}>
                สภาพอากาศเชียงใหม่ล่าสุด
              </span>
              <span className={`pill mono ${metrics.environment.recommendIndoor ? "pill-amber" : "pill-jade"}`}>
                <WindIcon width={13} height={13} />
                <span>{metrics.environment.pm25} µg/m³</span>
                <span>·</span>
                <span>{metrics.environment.recommendIndoor ? "ฝุ่นสูง แนะนำในร่ม" : "อากาศดีมาก"}</span>
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Hero Map: Live Chiang Mai PM2.5 + Crowd Density Map */}
      <ChiangMaiPmMap
        environment={metrics.environment}
        traffic={metrics.traffic}
        pulses={pulses}
        osmPlaces={osmPlaces}
      />

      {/* Admin-only Bottom 2-Column Row: Cost Meter & PDPA Audit Log */}
      {isAdmin && costMeter && pdpaAudit && (
        <div className="split-2">
          <section className="sheet sheet-pad">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
              <h2 className="section-title">ต้นทุนระบบรายเดือน</h2>
              <span className="pill pill-jade mono">
                {costMeter.costPerExplorerThb} THB / คน
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem", margin: "0.8rem 0 0.55rem" }}>
              <span className="mono" style={{ fontSize: "2.1rem", fontWeight: 700 }}>
                {costMeter.estimatedMonthlyCostThb}
              </span>
              <span className="mono muted" style={{ fontSize: "0.9rem" }}>
                / {costMeter.monthlyBudgetThb} THB/เดือน ({costMeter.explorerCount} Explorers)
              </span>
            </div>

            <div className="meter-track" role="progressbar" aria-valuenow={budgetPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="meter-fill" style={{ transform: `scaleX(${budgetPct / 100})` }} />
            </div>

            <details style={{ marginTop: "0.85rem" }}>
              <summary className="muted" style={{ cursor: "pointer", fontSize: "0.82rem", fontWeight: 600 }}>
                ดูรายละเอียดต้นทุนแยกตามบริการ
              </summary>
              <table className="data-table" style={{ marginTop: "0.55rem" }}>
                <tbody>
                  <tr>
                    <td style={{ paddingLeft: 0 }}>LINE Reply API</td>
                    <td className="num-col" style={{ paddingRight: 0 }}>{costMeter.breakdown.lineReplyApiThb} THB</td>
                  </tr>
                  <tr>
                    <td style={{ paddingLeft: 0 }}>Vercel + Supabase (Free Tier)</td>
                    <td className="num-col" style={{ paddingRight: 0 }}>{costMeter.breakdown.vercelAndSupabaseThb} THB</td>
                  </tr>
                  <tr>
                    <td style={{ paddingLeft: 0 }}>AI Ranking + Open-Meteo + Traffic</td>
                    <td className="num-col" style={{ paddingRight: 0 }}>{costMeter.breakdown.geminiFlashLiteThb} THB</td>
                  </tr>
                </tbody>
              </table>
            </details>
          </section>

          <section className="ledger">
            <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
              <div>
                <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <ShieldCheckIcon />
                  <span>บันทึกความปลอดภัยและ PDPA</span>
                </h2>
                <div className="muted" style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>
                  ประมวลผลพิกัดใน RAM แล้วลบทิ้งทันที: <span className="mono">{pdpaAudit.ramOnlyLookups}</span> ครั้ง
                </div>
              </div>

              <span className="pill pill-jade mono" style={{ fontSize: "0.82rem", padding: "0.3rem 0.65rem" }}>
                GPS Rows Stored: {pdpaAudit.gpsRowsStored}
              </span>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>เหตุการณ์</th>
                    <th>รหัสผู้ใช้งาน (Hash)</th>
                    <th className="num-col">เวลา</th>
                  </tr>
                </thead>
                <tbody>
                  {pdpaAudit.recentEvents.slice(0, 6).map((ev) => (
                    <tr key={ev.id}>
                      <td>
                        <span className={ev.eventType === "scam_blocked" || ev.eventType === "rate_limited" ? "pill pill-crimson" : "pill"}>
                          {ev.eventType}
                        </span>
                      </td>
                      <td className="mono muted">{ev.explorerHash ?? "—"}</td>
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
      )}

      {/* Host-only Full-Width Per-Pulse Pass Summary */}
      {isHost && hostMetrics && (
        <section className="ledger">
          <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
            <div>
              <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <StoreIcon />
                <span>สรุป Pass รายพิกัดลับของคุณ ({hostMetrics.pulses.length})</span>
              </h2>
              <div className="muted" style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>
                ติดตามโควตาที่เปิดรับ ยอดขอรับ และเช็กอินจริงหน้าร้านเฉพาะบัญชีของคุณ
              </div>
            </div>

            <Link href="/host" className="btn btn-primary btn-sm">
              <span>จัดการร้าน &amp; เช็กอิน Pass</span>
              <ArrowRightIcon />
            </Link>
          </div>

          {hostMetrics.pulses.length === 0 ? (
            <div style={{ padding: "1.25rem", display: "grid", gap: "0.65rem" }}>
              <div className="muted" style={{ fontSize: "0.88rem" }}>
                ร้านของคุณยังไม่มีพิกัดลับที่เปิดรับอยู่ — ไปที่พอร์ทัลร้านค้าเพื่อสร้างพิกัดลับหรือส่งคำขอรับรอง Host
              </div>
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>พิกัดลับ</th>
                    <th className="num-col">เปิดรับ</th>
                    <th className="num-col">ขอรับแล้ว</th>
                    <th className="num-col">ใช้ไปแล้ว</th>
                  </tr>
                </thead>
                <tbody>
                  {hostMetrics.pulses.map((p) => (
                    <tr key={p.pulseId}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.title}</div>
                        <div className="muted" style={{ fontSize: "0.75rem" }}>
                          {p.district} · เหลือ {p.remainingPasses} สิทธิ์
                        </div>
                      </td>
                      <td className="num-col">{p.maxPasses}</td>
                      <td className="num-col">{p.claimedPasses}</td>
                      <td className="num-col" style={{ color: "var(--jade)", fontWeight: 700 }}>
                        {p.redeemedPasses}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Admin-only Host Verification Queue */}
      {isAdmin && (
        <section className="ledger">
          <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
            <div>
              <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <StoreIcon />
                <span>คิวรับรองร้านค้า (Host) ({hosts.length})</span>
              </h2>
              <div className="muted" style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>
                อนุมัติหรือระงับสิทธิ์ร้านค้าแบบเรียลไทม์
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
                        <div className="mono muted" style={{ fontSize: "0.75rem" }}>{host.id}</div>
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
                          <span className="pill pill-amber">รอรับรอง</span>
                        ) : (
                          <span className="pill pill-crimson">ยังไม่รับรอง</span>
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

      {confirmVerifyHost && (
        <div
          className="auth-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmVerifyHost(null)}
        >
          <div className="auth-modal-card sheet sheet-pad" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <h3 className="section-title">
                {confirmVerifyHost.verified
                  ? "ยืนยันการระงับสิทธิ์ Verified Host"
                  : "ยืนยันการอนุมัติ Verified Host"}
              </h3>
              <span className={`pill ${confirmVerifyHost.verified ? "pill-amber" : "pill-jade"}`}>
                {confirmVerifyHost.verified ? "ระงับสิทธิ์" : "ตรวจสอบเอกสาร"}
              </span>
            </div>

            <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--ink-2)" }}>
              {confirmVerifyHost.verified
                ? "หากระงับสิทธิ์ ร้านค้านี้จะไม่สามารถเผยแพร่พิกัดลับใหม่ได้จนกว่าจะอนุมัติอีกครั้ง"
                : "กรุณาตรวจสอบข้อมูลและเอกสารร้านค้าให้เรียบร้อยก่อนอนุมัติ เนื่องจาก Host ที่ผ่านการรับรองสามารถเผยแพร่พิกัดลับขึ้นหน้าแรกได้ทันที"}
            </p>

            <div className="sheet sheet-pad" style={{ background: "var(--bg)", display: "grid", gap: "0.35rem", fontSize: "0.84rem" }}>
              <div><strong>ชื่อร้านค้า:</strong> {confirmVerifyHost.name}</div>
              <div><strong>ย่าน:</strong> {confirmVerifyHost.district}</div>
              <div><strong>แพ็กเกจ:</strong> {PLAN_LABEL[confirmVerifyHost.plan ?? "free"] ?? "Free"}</div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setConfirmVerifyHost(null)}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className={`btn btn-sm ${confirmVerifyHost.verified ? "btn-primary" : "btn-jade"}`}
                onClick={() => executeToggleHostVerification(confirmVerifyHost)}
              >
                {confirmVerifyHost.verified ? "ยืนยันระงับสิทธิ์" : "ยืนยันอนุมัติ Verified"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
