"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon, CopyIcon, ShieldCheckIcon, TicketIcon } from "@/components/Icons";
import { Pulse } from "@/types/domain";

export function InstantPassDesk({ pulses }: { pulses: Pulse[] }) {
  const available = pulses.filter((p) => p.claimedPasses < p.maxPasses);
  const [selectedId, setSelectedId] = useState(available[0]?.id ?? "");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [issued, setIssued] = useState<{
    signature: string;
    pulseTitle: string;
    passPerk: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedPulse = available.find((p) => p.id === selectedId) ?? available[0];

  async function handleClaim() {
    if (!selectedPulse) return;
    setLoading(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch("/api/passes/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pulseId: selectedPulse.id,
          explorerId: `desk-demo-${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "ไม่สามารถออก Pass ได้");
      } else {
        setIssued({
          signature: data.pass.signature,
          pulseTitle: data.pulse.title,
          passPerk: data.pulse.passPerk,
        });
      }
    } catch {
      setError("เชื่อมต่อ API ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  async function copyCode() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.signature);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <aside className="sheet sheet-pad" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "0.9rem" }}>
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <TicketIcon />
            <span>ออก Pass ทดลองใช้งาน (HMAC)</span>
          </h2>
          <span className="pill pill-jade">
            <ShieldCheckIcon width={13} height={13} />
            <span>Single-Use</span>
          </span>
        </div>
        <p className="muted" style={{ fontSize: "0.86rem", margin: "0.4rem 0 0.9rem" }}>
          เลือก Pulse ด้านล่างเพื่อออกรหัส Pass 12 หลัก แล้วนำไปเช็กอินที่หน้า Host Portal ได้ทันที
        </p>

        <label className="field-label" htmlFor="instant-pulse-select">
          เลือก Pulse ที่ต้องการรับสิทธิ์
        </label>
        <select
          id="instant-pulse-select"
          className="select"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          {available.map((p) => (
            <option key={p.id} value={p.id}>
              [{p.district}] {p.title}
            </option>
          ))}
        </select>

        {selectedPulse && (
          <div style={{ marginTop: "0.65rem", fontSize: "0.84rem", color: "var(--ink-2)" }}>
            สิทธิ์: <strong style={{ color: "var(--ink)" }}>{selectedPulse.passPerk}</strong>
          </div>
        )}
      </div>

      <div>
        <button
          type="button"
          className="btn btn-primary"
          style={{ width: "100%" }}
          onClick={handleClaim}
          disabled={loading || !selectedPulse}
        >
          <TicketIcon />
          <span>{loading ? "กำลังลงลายเซ็น HMAC..." : "ออกรหัส Pass ทดสอบ"}</span>
        </button>

        {issued && (
          <div className="pass-stamp">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
              <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--jade)" }}>
                PASS READY • VALID 4 HRS
              </span>
              <button type="button" className="btn btn-outline btn-sm" onClick={copyCode}>
                <CopyIcon />
                <span>{copied ? "คัดลอกแล้ว" : "คัดลอกรหัส"}</span>
              </button>
            </div>
            <div className="mono" style={{ fontSize: "1.45rem", fontWeight: 700, letterSpacing: "0.06em", margin: "0.35rem 0" }}>
              {issued.signature}
            </div>
            <div style={{ fontSize: "0.82rem", color: "var(--ink-2)" }}>{issued.pulseTitle}</div>
            <div style={{ marginTop: "0.55rem" }}>
              <Link href={`/host?code=${issued.signature}`} className="btn btn-jade btn-sm">
                <span>นำไปเช็กอินที่ Host Portal</span>
                <ArrowRightIcon />
              </Link>
            </div>
          </div>
        )}

        {error && <div className="notice notice-crimson">{error}</div>}
      </div>
    </aside>
  );
}
