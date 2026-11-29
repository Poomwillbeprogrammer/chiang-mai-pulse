"use client";

import Link from "next/link";
import { useState } from "react";
import { ExplorerAuthModal } from "@/components/ExplorerAuthModal";
import { ArrowRightIcon, CopyIcon, ShuffleIcon, TicketIcon } from "@/components/Icons";
import { useLanguage } from "@/lib/i18n";
import { localizeApiError, localizeDistrict, localizePulse } from "@/lib/i18n-pulses";
import { Pulse } from "@/types/domain";

export function InstantPassDesk({ pulses }: { pulses: Pulse[] }) {
  const { locale, isEn } = useLanguage();
  const available = pulses.filter((p) => p.claimedPasses < p.maxPasses);
  const [selectedId, setSelectedId] = useState(available[0]?.id ?? "");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [issued, setIssued] = useState<{
    signature: string;
    pulseTitle: string;
    passPerk: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedPulse = available.find((p) => p.id === selectedId) ?? available[0];
  const localizedSelected = selectedPulse ? localizePulse(selectedPulse, locale) : undefined;

  function shufflePulse() {
    if (available.length <= 1) return;
    const pool = available.filter((p) => p.id !== selectedId);
    const randomPick = pool[Math.floor(Math.random() * pool.length)];
    if (randomPick) {
      setSelectedId(randomPick.id);
      setIssued(null);
      setError(null);
    }
  }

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
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setAuthModalOpen(true);
        return;
      }
      if (!res.ok) {
        setError(localizeApiError(data.error, locale, "Failed to issue Pass."));
      } else {
        const matchedPulse = localizePulse(data.pulse as Pulse, locale);
        setIssued({
          signature: data.pass.signature,
          pulseTitle: matchedPulse.title,
          passPerk: matchedPulse.passPerk,
        });
      }
    } catch {
      setError(isEn ? "Failed to connect to API." : "เชื่อมต่อ API ไม่สำเร็จ");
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
    <aside
      className="sheet sheet-pad"
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: "0.85rem",
        minWidth: 0,
        maxWidth: "100%",
      }}
    >
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "0.65rem", minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <h2 className="section-title" style={{ fontSize: "1.25rem" }}>
            {isEn ? "Random Pick & Instant Pass" : "สุ่มที่เที่ยว & รับ Pass ด่วน"}
          </h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={shufflePulse}>
            <ShuffleIcon />
            <span>{isEn ? "Surprise Me" : "สุ่มพิกัดลับ"}</span>
          </button>
        </div>

        <div style={{ minWidth: 0 }}>
          <label className="field-label" htmlFor="instant-pulse-select">
            {isEn ? "Choose an area / Hidden Gem" : "เลือกพื้นที่ / พิกัดลับที่ต้องการ"}
          </label>
          <select
            id="instant-pulse-select"
            className="select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {available.map((p) => {
              const lp = localizePulse(p, locale);
              return (
                <option key={p.id} value={p.id}>
                  [{localizeDistrict(p.district, locale)}] {lp.title}
                </option>
              );
            })}
          </select>
        </div>

        {localizedSelected && (
          <div style={{ padding: "0.55rem 0.75rem", background: "var(--bg)", border: "1px solid var(--rule)", borderRadius: "6px", fontSize: "0.84rem" }}>
            <span className="muted">{isEn ? "Pass Perk: " : "สิทธิ์พิเศษ Pass: "}</span>
            <strong style={{ color: "var(--ink)" }}>{localizedSelected.passPerk}</strong>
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
          <span>
            {loading
              ? isEn
                ? "Signing HMAC Pass..."
                : "กำลังลงลายเซ็น HMAC..."
              : isEn
                ? "Claim Instant Pass"
                : "ออกรหัส Pass รับสิทธิ์"}
          </span>
        </button>

        {issued && (
          <div className="pass-stamp">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--jade)" }}>
                PASS READY • SINGLE-USE
              </span>
              <button type="button" className="btn btn-outline btn-sm" onClick={copyCode}>
                <CopyIcon />
                <span>{copied ? (isEn ? "Copied" : "คัดลอกแล้ว") : isEn ? "Copy" : "คัดลอก"}</span>
              </button>
            </div>
            <div className="mono" style={{ fontSize: "1.35rem", fontWeight: 700, letterSpacing: "0.06em", margin: "0.3rem 0" }}>
              {issued.signature}
            </div>
            <div style={{ fontSize: "0.8rem", color: "var(--ink-2)" }}>{issued.pulseTitle}</div>
            <div style={{ marginTop: "0.5rem" }}>
              <Link href={`/host?code=${issued.signature}`} className="btn btn-jade btn-sm">
                <span>{isEn ? "Check in at Host Portal" : "นำไปเช็กอินที่พอร์ทัลร้านค้า"}</span>
                <ArrowRightIcon />
              </Link>
            </div>
          </div>
        )}

        {error && <div className="notice notice-crimson">{error}</div>}
      </div>

      <ExplorerAuthModal
        open={authModalOpen}
        pulseTitle={localizedSelected?.title}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          void handleClaim();
        }}
      />
    </aside>
  );
}
