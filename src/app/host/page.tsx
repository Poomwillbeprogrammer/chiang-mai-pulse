"use client";

import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ClockIcon, ShieldCheckIcon, StoreIcon, TicketIcon } from "@/components/Icons";
import { getSpotlightDaysRemaining, SPOTLIGHT_DAYS_BY_PLAN } from "@/lib/spotlight";
import { Host, HostDashboardMetrics, Pulse, SessionUser, SubscriptionPlan } from "@/types/domain";

const DISTRICT_PRESETS: Record<string, { lat: number; lng: number }> = {
  "คูเมือง": { lat: 18.7883, lng: 98.9853 },
  "นิมมาน": { lat: 18.7975, lng: 98.9678 },
  "สันติธรรม": { lat: 18.8012, lng: 98.9756 },
  "ช้างม่อย": { lat: 18.7905, lng: 98.9961 },
  "วัดเกต": { lat: 18.7897, lng: 99.0044 },
  "สุเทพ": { lat: 18.7764, lng: 98.9482 },
  "แม่ริม": { lat: 18.9125, lng: 98.9438 },
};

const TIER_CARDS: {
  id: SubscriptionPlan;
  label: string;
  priceThb: number;
  maxActivePulses: number | null;
  maxPassesPerPulse: number;
  spotlightDays: number;
  bullets: string[];
}[] = [
  {
    id: "free",
    label: "Free",
    priceThb: 0,
    maxActivePulses: 1,
    maxPassesPerPulse: 20,
    spotlightDays: SPOTLIGHT_DAYS_BY_PLAN.free,
    bullets: [
      "ไม่รวมโฆษณา Hero Spotlight (0 วัน)",
      "สูงสุด 1 พิกัดลับ",
      "ไม่เกิน 20 Pass / พิกัดลับ",
      "HMAC Check-in ฟรี",
    ],
  },
  {
    id: "pro",
    label: "Pro",
    priceThb: 299,
    maxActivePulses: 5,
    maxPassesPerPulse: 100,
    spotlightDays: SPOTLIGHT_DAYS_BY_PLAN.pro,
    bullets: [
      "ขึ้นโฆษณา Hero Spotlight ได้ 7 วัน",
      "สูงสุด 5 พิกัดลับ",
      "สูงสุด 100 Pass / พิกัดลับ",
      "เหมาะกับคาเฟ่และแกลเลอรี",
    ],
  },
  {
    id: "city_partner",
    label: "City Partner",
    priceThb: 990,
    maxActivePulses: null,
    maxPassesPerPulse: 500,
    spotlightDays: SPOTLIGHT_DAYS_BY_PLAN.city_partner,
    bullets: [
      "ขึ้นโฆษณา Hero Spotlight ได้ 30 วัน (แสดงก่อน Pro)",
      "ไม่จำกัดจำนวนพิกัดลับ",
      "สูงสุด 500 Pass / พิกัดลับ",
      "เหมาะกับเทศกาลและชุมชน",
    ],
  },
];

function HostPortalContent() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get("code")?.toUpperCase() ?? "";

  const [session, setSession] = useState<SessionUser | null>(null);
  const [hosts, setHosts] = useState<Host[]>([]);
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const [hostMetrics, setHostMetrics] = useState<HostDashboardMetrics | null>(null);

  const [passCode, setPassCode] = useState(initialCode);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    ok: boolean;
    message: string;
    pulseTitle?: string;
    passPerk?: string;
  } | null>(null);

  const [hostId, setHostId] = useState("host-nimman-roast");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Pulse["category"]>("cafe");
  const [setting, setSetting] = useState<Pulse["setting"]>("indoor");
  const [district, setDistrict] = useState("นิมมาน");
  const [lat, setLat] = useState(18.7975);
  const [lng, setLng] = useState(98.9678);
  const [startsAt, setStartsAt] = useState("10:00");
  const [endsAt, setEndsAt] = useState("20:00");
  const [passPerk, setPassPerk] = useState("");
  const [maxPasses, setMaxPasses] = useState(20);
  const [publishLoading, setPublishLoading] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    ok: boolean;
    message: string;
    isQuotaExceeded?: boolean;
  } | null>(null);

  const [upgradeLoading, setUpgradeLoading] = useState<SubscriptionPlan | null>(null);
  const [upgradeNotice, setUpgradeNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [requestVerifyLoading, setRequestVerifyLoading] = useState(false);
  const [requestVerifyNotice, setRequestVerifyNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [meRes, pulseRes, metricsRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/pulses", { cache: "no-store" }),
        fetch("/api/dashboard/metrics", { cache: "no-store" }),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        const user = meData.authenticated ? (meData.user as SessionUser) : null;
        setSession(user);
        if (user?.role === "host" && user.hostId) {
          setHostId(user.hostId);
        }
      }
      if (pulseRes.ok) {
        const data = await pulseRes.json();
        setHosts(data.hosts ?? []);
        setPulses(data.pulses ?? []);
      }
      if (metricsRes.ok) {
        const mData = await metricsRes.json();
        setHostMetrics(mData.hostMetrics ?? null);
      }
    } catch {
      // Ignore transient load error
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialCode) setPassCode(initialCode);
  }, [initialCode]);

  const isHostRole = session?.role === "host";
  const effectiveHostId = isHostRole && session?.hostId ? session.hostId : hostId;
  const activeHost = hosts.find((h) => h.id === effectiveHostId) ?? null;
  const currentPlan: SubscriptionPlan = activeHost?.plan ?? "free";
  const currentTier = TIER_CARDS.find((t) => t.id === currentPlan) ?? TIER_CARDS[0];
  const activeHostPulseCount = pulses.filter((p) => p.hostId === effectiveHostId).length;
  const spotlightDaysRemaining = getSpotlightDaysRemaining(activeHost?.spotlightExpiresAt);

  async function handleVerifyPass(e: FormEvent) {
    e.preventDefault();
    setVerifyLoading(true);
    setVerifyResult(null);
    try {
      const res = await fetch("/api/passes/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passCode }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setVerifyResult({
          ok: false,
          message: data.reason ?? "ตรวจสอบ Pass ไม่สำเร็จ",
        });
      } else {
        setVerifyResult({
          ok: true,
          message: `ยืนยันและเช็กอิน Pass ${data.pass.signature} สำเร็จ (บันทึก Footfall จริงแล้ว)`,
          pulseTitle: data.pulse?.title,
          passPerk: data.pulse?.passPerk,
        });
        loadData();
      }
    } catch {
      setVerifyResult({ ok: false, message: "ไม่สามารถเชื่อมต่อ API ได้" });
    } finally {
      setVerifyLoading(false);
    }
  }

  async function handleUpgradePlan(plan: SubscriptionPlan) {
    if (!effectiveHostId) return;
    setUpgradeLoading(plan);
    setUpgradeNotice(null);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hostId: effectiveHostId, plan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUpgradeNotice({ ok: false, text: data.error ?? "อัปเกรดแพ็กเกจไม่สำเร็จ" });
        return;
      }
      const updated = data.host as Host;
      setHosts((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
      const tierInfo = TIER_CARDS.find((t) => t.id === plan);
      const grantedDays = typeof data.spotlightDays === "number" ? data.spotlightDays : (tierInfo?.spotlightDays ?? 0);
      const spotlightMsg =
        grantedDays === 0
          ? "ปิดสิทธิ์โฆษณา Hero Spotlight แล้ว"
          : updated.verified
            ? `ขึ้นโฆษณา Hero Spotlight บนหน้าสำรวจพิกัดลับได้ ${grantedDays} วัน (อยู่สไลด์แรกทันที)`
            : `ได้สิทธิ์โฆษณา Hero Spotlight ${grantedDays} วัน (จะแสดงบนหน้าแรกทันทีเมื่อ Admin อนุมัติ Verified)`;
      setUpgradeNotice({
        ok: true,
        text: `เปลี่ยนแพ็กเกจเป็น ${tierInfo?.label ?? plan} เรียบร้อยแล้ว — ${spotlightMsg} (${data.prototypeNotice})`,
      });
      if (publishResult?.isQuotaExceeded) {
        setPublishResult(null);
      }
    } catch {
      setUpgradeNotice({ ok: false, text: "ไม่สามารถเชื่อมต่อ API ได้" });
    } finally {
      setUpgradeLoading(null);
    }
  }

  async function handleRequestVerification() {
    if (!effectiveHostId) return;
    setRequestVerifyLoading(true);
    setRequestVerifyNotice(null);
    try {
      const res = await fetch("/api/hosts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request_verification", hostId: effectiveHostId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRequestVerifyNotice({ ok: false, text: data.error ?? "ส่งคำขอรับรองไม่สำเร็จ" });
        return;
      }
      const updated = data.host as Host;
      setHosts((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
      setRequestVerifyNotice({ ok: true, text: data.message });
    } catch {
      setRequestVerifyNotice({ ok: false, text: "ไม่สามารถเชื่อมต่อ API ได้" });
    } finally {
      setRequestVerifyLoading(false);
    }
  }

  async function handlePublishPulse(e: FormEvent) {
    e.preventDefault();
    setPublishLoading(true);
    setPublishResult(null);
    try {
      const res = await fetch("/api/pulses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hostId: effectiveHostId,
          title,
          description,
          category,
          setting,
          district,
          lat,
          lng,
          startsAt,
          endsAt,
          passPerk,
          maxPasses,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPublishResult({
          ok: false,
          message: data.error ?? "สร้างพิกัดลับไม่สำเร็จ",
          isQuotaExceeded: res.status === 402,
        });
      } else {
        setPublishResult({
          ok: true,
          message: `เผยแพร่ "${data.pulse.title}" เรียบร้อย — Explorer ค้นหาเจอได้ทันที`,
        });
        setTitle("");
        setDescription("");
        setPassPerk("");
        loadData();
      }
    } catch {
      setPublishResult({ ok: false, message: "ไม่สามารถเชื่อมต่อ API ได้" });
    } finally {
      setPublishLoading(false);
    }
  }

  function applyDistrict(name: string) {
    setDistrict(name);
    const coords = DISTRICT_PRESETS[name];
    if (coords) {
      setLat(coords.lat);
      setLng(coords.lng);
    }
  }

  function fillScamDemo() {
    if (!isHostRole) {
      setHostId("host-nimman-roast");
    }
    setTitle("โปรลับชวนเที่ยวเชียงใหม่");
    setDescription("กรุณาโอนเงินล่วงหน้าเพื่อจองสิทธิ์เข้างาน");
    setPassPerk("ส่วนลดพิเศษ 50%");
  }

  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      <section style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem", borderBottom: "1px solid var(--rule)", paddingBottom: "1rem" }}>
        <div>
          <h1 className="page-title">พอร์ทัลร้านค้า</h1>
          <p className="lead" style={{ marginTop: "0.35rem" }}>
            เช็กอิน Pass หน้างานเพื่อวัด Footfall จริง และเผยแพร่พิกัดลับภายใต้ Verified Host + Subscription Quota + Anti-Scam Gate
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          {activeHost && (
            <span className={`pill ${activeHost.verified ? "pill-jade" : "pill-amber"}`}>
              <StoreIcon width={13} height={13} />
              <span>
                {activeHost.name} · {currentTier.label}
              </span>
            </span>
          )}
          <span className="pill pill-jade">
            <ShieldCheckIcon width={14} height={14} />
            <span>HMAC Single-Use + Anti-Scam Active</span>
          </span>
          <Link href="/dashboard" className="btn btn-outline btn-sm">
            ดู Live Dashboard
          </Link>
        </div>
      </section>

      {/* Host Pass Summary Strip (Matches /dashboard Host KPIs) */}
      {isHostRole && hostMetrics && (
        <section className="kpi-strip kpi-strip-3" aria-label="สรุป Pass ของร้านคุณ">
          <div className="kpi-cell">
            <div className="kpi-label">พิกัดลับของร้านคุณที่เปิดรับอยู่</div>
            <div className="kpi-value num">{hostMetrics.activePulses}</div>
            <div className="kpi-sub">จากทั้งหมด {hostMetrics.totalPulses} พิกัดลับของร้าน</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Pass ที่เปิดรับทั้งหมด</div>
            <div className="kpi-value num">{hostMetrics.totalPassesOpen}</div>
            <div className="kpi-sub num-sans">คงเหลือให้กดรับ {hostMetrics.totalPassesRemaining} สิทธิ์</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Pass ที่ถูกขอรับ / ใช้ไปแล้ว</div>
            <div className="kpi-value num" style={{ color: "var(--jade)" }}>
              {hostMetrics.passesRedeemed}
              <span className="muted" style={{ fontSize: "0.95rem", fontWeight: 600 }}>
                {" "}
                / {hostMetrics.passesClaimed} ขอรับ
              </span>
            </div>
            <div className="kpi-sub num-sans">
              เช็กอินใช้สิทธิ์แล้ว {hostMetrics.passesRedeemed} ครั้ง ({hostMetrics.redemptionRatePct}%)
            </div>
          </div>
        </section>
      )}

      {/* Unverified Host Banner + Request Verification Action */}
      {activeHost && !activeHost.verified && (
        <section className="sheet sheet-pad" style={{ borderColor: "var(--amber-rule)", background: "var(--amber-wash)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.85rem" }}>
            <div style={{ display: "grid", gap: "0.2rem" }}>
              <div style={{ fontWeight: 700, color: "var(--amber)" }}>
                บัญชี Host นี้ยังไม่ผ่านการรับรอง (Unverified Host — Gate 403)
              </div>
              <div style={{ fontSize: "0.86rem", color: "var(--ink-2)" }}>
                {activeHost.verificationRequested
                  ? "ส่งคำขอรับรองแล้ว — รอ Admin กดอนุมัติในหน้าแดชบอร์ดเรียลไทม์"
                  : "ส่งคำขอรับรองเพื่อให้ Chiang Mai City Admin ตรวจสอบและเปิดสิทธิ์เผยแพร่พิกัดลับ"}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              disabled={requestVerifyLoading}
              onClick={handleRequestVerification}
            >
              {requestVerifyLoading
                ? "กำลังส่งคำขอ..."
                : activeHost.verificationRequested
                  ? "ส่งคำขอรับรอง Host อีกครั้ง"
                  : "ส่งคำขอรับรอง Host"}
            </button>
          </div>

          {requestVerifyNotice && (
            <div className={`notice ${requestVerifyNotice.ok ? "notice-jade" : "notice-crimson"}`}>
              {requestVerifyNotice.text}
            </div>
          )}
        </section>
      )}

      {/* Prototype Subscription Upgrade Panel */}
      <section id="subscription-panel" className="ledger">
        <div style={{ padding: "0.95rem 1.25rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
          <div>
            <h2 className="section-title">
              Host Subscription Tier: {currentTier.label}
            </h2>
            <div className="muted" style={{ fontSize: "0.82rem", marginTop: "0.15rem" }}>
              ใช้งานแล้ว{" "}
              <span className="mono" style={{ color: "var(--ink)", fontWeight: 700 }}>
                {activeHostPulseCount} / {currentTier.maxActivePulses ?? "∞"}
              </span>{" "}
              พิกัดลับที่เปิดอยู่ · โควตาสูงสุด{" "}
              <span className="mono" style={{ color: "var(--ink)", fontWeight: 700 }}>
                {currentTier.maxPassesPerPulse}
              </span>{" "}
              Pass / พิกัดลับ
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.45rem" }}>
            {activeHost && currentTier.spotlightDays > 0 && (
              activeHost.verified ? (
                <Link href="/" className="pill pill-jade">
                  <span>
                    Hero Spotlight เหลือ {spotlightDaysRemaining}/{currentTier.spotlightDays} วัน · ดูหน้าแรก
                  </span>
                </Link>
              ) : (
                <span className="pill pill-amber">
                  สิทธิ์โฆษณา {currentTier.spotlightDays} วัน รอ Admin อนุมัติ Verified
                </span>
              )
            )}
            <span className="pill pill-amber">
              Prototype Billing: ไม่ตัดเงินจริง
            </span>
          </div>
        </div>

        <div
          style={{
            padding: "1.1rem 1.25rem",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "0.9rem",
          }}
        >
          {TIER_CARDS.map((tier) => {
            const isCurrent = tier.id === currentPlan;
            const busy = upgradeLoading === tier.id;
            return (
              <div
                key={tier.id}
                style={{
                  border: isCurrent ? "1px solid var(--jade)" : "1px solid var(--rule)",
                  background: isCurrent ? "var(--jade-wash)" : "var(--bg)",
                  borderRadius: "8px",
                  padding: "0.95rem 1rem",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "0.75rem",
                }}
              >
                <div style={{ display: "grid", gap: "0.4rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem" }}>
                    <strong style={{ fontSize: "1rem" }}>{tier.label}</strong>
                    {isCurrent && <span className="pill pill-jade">แพ็กเกจปัจจุบัน</span>}
                  </div>
                  <div className="mono" style={{ fontSize: "1.25rem", fontWeight: 700 }}>
                    {tier.priceThb === 0 ? "0 THB" : `${tier.priceThb} THB`}
                    <span className="muted" style={{ fontSize: "0.76rem", fontWeight: 500 }}> / เดือน</span>
                  </div>
                  <div>
                    <span className={`pill ${tier.spotlightDays > 0 ? "pill-terracotta" : ""}`}>
                      {tier.spotlightDays > 0
                        ? `โฆษณา Hero Spotlight: ${tier.spotlightDays} วัน`
                        : "ไม่รวมโฆษณา Hero (0 วัน)"}
                    </span>
                  </div>
                  <ul style={{ margin: "0.2rem 0 0", paddingLeft: "1.1rem", fontSize: "0.82rem", color: "var(--ink-2)", display: "grid", gap: "0.2rem" }}>
                    {tier.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  className={`btn btn-sm ${isCurrent ? "btn-outline" : tier.id === "pro" ? "btn-primary" : "btn-jade"}`}
                  disabled={isCurrent || upgradeLoading !== null || !activeHost}
                  onClick={() => handleUpgradePlan(tier.id)}
                >
                  {isCurrent
                    ? "กำลังใช้งานอยู่"
                    : busy
                      ? "กำลังสลับแพ็กเกจ..."
                      : `Demo Upgrade -> ${tier.label}`}
                </button>
              </div>
            );
          })}
        </div>

        {upgradeNotice && (
          <div style={{ padding: "0 1.25rem 1rem" }}>
            <div className={`notice ${upgradeNotice.ok ? "notice-jade" : "notice-crimson"}`} style={{ marginTop: 0 }}>
              {upgradeNotice.text}
            </div>
          </div>
        )}
      </section>

      <div className="split-desk">
        {/* Left: Verify & Redeem Pass */}
        <section className="sheet sheet-pad">
          <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <TicketIcon />
            <span>ตรวจและเช็กอิน Pass หน้างาน</span>
          </h2>
          <p className="muted" style={{ fontSize: "0.86rem", margin: "0.35rem 0 1rem" }}>
            กรอกรหัส Pass 12 หลักจาก Explorer (กดตรวจซ้ำด้วยรหัสเดิมเพื่อทดสอบการบล็อกใช้ซ้ำ)
          </p>

          <form onSubmit={handleVerifyPass} style={{ display: "grid", gap: "0.85rem" }}>
            <div>
              <label className="field-label" htmlFor="pass-code-input">
                รหัส Pass (12 ตัวอักษร)
              </label>
              <input
                id="pass-code-input"
                className="input mono"
                placeholder="A1B2C3D4E5F6"
                value={passCode}
                onChange={(e) => setPassCode(e.target.value.toUpperCase())}
                required
              />
            </div>
            <button type="submit" className="btn btn-jade" disabled={verifyLoading}>
              {verifyLoading ? "กำลังตรวจสอบ HMAC..." : "ตรวจสอบและใช้สิทธิ์ Pass"}
            </button>
          </form>

          {verifyResult && (
            <div className={`notice ${verifyResult.ok ? "notice-jade" : "notice-crimson"}`}>
              <div style={{ fontWeight: 700, marginBottom: "0.2rem" }}>
                {verifyResult.ok ? "VERIFIED & REDEEMED" : "REJECTED"}
              </div>
              <div>{verifyResult.message}</div>
              {verifyResult.pulseTitle && (
                <div style={{ marginTop: "0.4rem", fontSize: "0.84rem" }}>
                  <strong>{verifyResult.pulseTitle}</strong> — {verifyResult.passPerk}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: Publish New Pulse */}
        <section className="sheet sheet-pad">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
            <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <StoreIcon />
              <span>สร้างพิกัดลับใหม่ (Verified + Quota Gate)</span>
            </h2>
            <button type="button" className="btn btn-outline btn-sm" onClick={fillScamDemo}>
              เติมข้อความทดสอบ Anti-Scam
            </button>
          </div>
          <p className="muted" style={{ fontSize: "0.86rem", margin: "0.35rem 0 1rem" }}>
            ตรวจสอบสิทธิ์ Verified Host (403), โควตาแพ็กเกจ (402), พิกัดเชียงใหม่ + เวลา (400), ชื่อซ้ำ (409) และ Anti-Scam (400)
          </p>

          <form onSubmit={handlePublishPulse} style={{ display: "grid", gap: "0.85rem" }}>
            <div>
              <label className="field-label" htmlFor="host-select">
                {isHostRole ? "บัญชี Host ของคุณ (ล็อกตามเซสชัน)" : "เลือก Host (Admin Mode)"}
              </label>
              {isHostRole ? (
                <div
                  className="input"
                  style={{
                    background: "var(--bg)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                  }}
                >
                  <strong>{activeHost?.name ?? session?.displayName ?? effectiveHostId}</strong>
                  <span className={`pill ${activeHost?.verified ? "pill-jade" : "pill-crimson"}`}>
                    {activeHost?.verified ? "Verified" : "Unverified"} · {currentTier.label}
                  </span>
                </div>
              ) : (
                <select id="host-select" className="select" value={hostId} onChange={(e) => setHostId(e.target.value)}>
                  {hosts.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.verified ? "[Verified]" : "[Unverified]"} {h.name} ({h.district} · {h.plan ?? "free"})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="field-label" htmlFor="pulse-title">ชื่อกิจกรรม / พิกัดลับ</label>
              <input
                id="pulse-title"
                className="input"
                placeholder="เช่น จิบกาแฟดริป & วาดโปสการ์ด — นิมมาน"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="field-label" htmlFor="pulse-desc">รายละเอียด</label>
              <textarea
                id="pulse-desc"
                className="textarea"
                rows={2}
                placeholder="อธิบายบรรยากาศและจุดเด่นของกิจกรรม..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="split-2">
              <div>
                <label className="field-label" htmlFor="pulse-category">หมวดหมู่</label>
                <select
                  id="pulse-category"
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Pulse["category"])}
                >
                  <option value="cafe">cafe (คาเฟ่)</option>
                  <option value="art">art (ศิลปะ/นิทรรศการ)</option>
                  <option value="workshop">workshop (เวิร์กชอป)</option>
                  <option value="music">music (ดนตรี)</option>
                  <option value="market">market (ตลาด)</option>
                  <option value="nature">nature (ธรรมชาติ)</option>
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="pulse-setting">พื้นที่ (สำหรับ PM2.5 Matcher)</label>
                <select
                  id="pulse-setting"
                  className="select"
                  value={setting}
                  onChange={(e) => setSetting(e.target.value as Pulse["setting"])}
                >
                  <option value="indoor">indoor (ในร่ม/ห้องแอร์)</option>
                  <option value="outdoor">outdoor (กลางแจ้ง)</option>
                </select>
              </div>
            </div>

            <div className="split-2">
              <div>
                <label className="field-label" htmlFor="pulse-start" style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                  <ClockIcon width={13} height={13} />
                  <span>เวลาเริ่ม (startsAt)</span>
                </label>
                <input
                  id="pulse-start"
                  type="time"
                  className="input mono"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="pulse-end" style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                  <ClockIcon width={13} height={13} />
                  <span>เวลาสิ้นสุด (endsAt)</span>
                </label>
                <input
                  id="pulse-end"
                  type="time"
                  className="input mono"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <span className="field-label">ย่านในเชียงใหม่ (ตั้งค่าพิกัดสถานที่อัตโนมัติ)</span>
              <div className="chip-row" style={{ marginBottom: "0.4rem" }}>
                {Object.keys(DISTRICT_PRESETS).map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`chip ${district === d ? "chip-active" : ""}`}
                    onClick={() => applyDistrict(d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div className="mono muted" style={{ fontSize: "0.78rem" }}>
                {district} ({lat}, {lng})
              </div>
            </div>

            <div className="split-2">
              <div>
                <label className="field-label" htmlFor="pulse-perk">สิทธิ์ Pass สำหรับ Explorer</label>
                <input
                  id="pulse-perk"
                  className="input"
                  placeholder="เช่น ฟรีเครื่องดื่มสมุนไพร 1 แก้ว"
                  value={passPerk}
                  onChange={(e) => setPassPerk(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="pulse-max">
                  จำนวน Pass สูงสุด (โควตาแพ็กเกจ: ≤ {currentTier.maxPassesPerPulse})
                </label>
                <input
                  id="pulse-max"
                  type="number"
                  min={1}
                  max={500}
                  className="input num"
                  value={maxPasses}
                  onChange={(e) => setMaxPasses(Number(e.target.value))}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={publishLoading}>
              {publishLoading ? "กำลังตรวจสอบความปลอดภัย..." : "เผยแพร่พิกัดลับ"}
            </button>
          </form>

          {publishResult && (
            <div className={`notice ${publishResult.ok ? "notice-jade" : "notice-crimson"}`}>
              <div style={{ fontWeight: 700, marginBottom: "0.2rem" }}>
                {publishResult.ok
                  ? "PUBLISHED"
                  : publishResult.isQuotaExceeded
                    ? "SUBSCRIPTION QUOTA REACHED (402)"
                    : "BLOCKED BY SECURITY GATE"}
              </div>
              <div>{publishResult.message}</div>
              {publishResult.isQuotaExceeded && currentPlan !== "city_partner" && (
                <div style={{ marginTop: "0.65rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={upgradeLoading !== null}
                    onClick={() => handleUpgradePlan(currentPlan === "free" ? "pro" : "city_partner")}
                  >
                    Demo Upgrade เป็น {currentPlan === "free" ? "Pro (299 THB/mo)" : "City Partner (990 THB/mo)"} ทันที
                  </button>
                  <a href="#subscription-panel" className="btn btn-outline btn-sm">
                    ดูรายละเอียดแพ็กเกจ
                  </a>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <section className="ledger">
        <div style={{ padding: "0.85rem 1rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 className="section-title">
            {isHostRole
              ? `พิกัดลับของร้านคุณ (${pulses.filter((p) => p.hostId === effectiveHostId).length})`
              : `พิกัดลับในระบบล่าสุด (${pulses.length})`}
          </h3>
          <span className="muted" style={{ fontSize: "0.8rem" }}>อัปเดตทันทีหลังเผยแพร่</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>ย่าน</th>
                <th>ชื่อพิกัดลับ</th>
                <th>เวลา</th>
                <th>พื้นที่</th>
                <th>สิทธิ์ Pass</th>
                <th className="num-col">จองแล้ว</th>
              </tr>
            </thead>
            <tbody>
              {(isHostRole ? pulses.filter((p) => p.hostId === effectiveHostId) : pulses.slice(0, 6)).map((p) => (
                <tr key={p.id}>
                  <td>{p.district}</td>
                  <td style={{ fontWeight: 600 }}>{p.title}</td>
                  <td className="mono muted" style={{ fontSize: "0.78rem" }}>
                    {p.startsAt}–{p.endsAt}
                  </td>
                  <td>
                    <span className={p.setting === "indoor" ? "pill pill-jade" : "pill pill-amber"}>
                      {p.setting}
                    </span>
                  </td>
                  <td className="muted">{p.passPerk}</td>
                  <td className="num-col">
                    {p.claimedPasses}/{p.maxPasses}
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

export default function HostPortalPage() {
  return (
    <Suspense fallback={<div className="sheet sheet-pad">กำลังโหลดพอร์ทัลร้านค้า...</div>}>
      <HostPortalContent />
    </Suspense>
  );
}
