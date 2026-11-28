"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ShieldCheckIcon, TicketIcon } from "@/components/Icons";

const QUICK_EXPLORERS = [
  {
    username: "explorer1",
    password: "pass2026",
    label: "Ploy (นิมมาน)",
    tag: "Explorer 1",
  },
  {
    username: "explorer2",
    password: "pass2026",
    label: "Ton (คูเมือง)",
    tag: "Explorer 2",
  },
  {
    username: "explorer3",
    password: "pass2026",
    label: "Mint (ช้างม่อย)",
    tag: "Explorer 3",
  },
];

export function ExplorerAuthModal({
  open,
  pulseTitle,
  onClose,
  onSuccess,
}: {
  open: boolean;
  pulseTitle?: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function submitAuth(payload: Record<string, unknown>) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }
      window.dispatchEvent(new Event("painaidee-auth-change"));
      onSuccess();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    await submitAuth({
      mode,
      username,
      password,
      ...(mode === "register" && displayName ? { displayName } : {}),
    });
  }

  return (
    <div
      className="auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="explorer-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="auth-modal-card sheet sheet-pad">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" }}>
          <div style={{ display: "grid", gap: "0.25rem" }}>
            <h2 id="explorer-auth-title" className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <TicketIcon />
              <span>เข้าสู่ระบบก่อนรับ Pass</span>
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: "0.84rem" }}>
              {pulseTitle
                ? `เข้าสู่ระบบเพื่อออกรหัส Pass สำหรับ "${pulseTitle}" (ป้องกันการปั๊มสิทธิ์ · 1 บัญชี/พิกัดลับ)`
                : "ค้นหาและสำรวจพิกัดลับได้ฟรี — ยืนยันตัวตนเฉพาะตอนกดรับสิทธิ์ Pass เพื่อป้องกันการปั๊มสิทธิ์"}
            </p>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
          >
            ปิด
          </button>
        </div>

        {/* 1-Click 3 Demo Explorers */}
        <div style={{ display: "grid", gap: "0.45rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.4rem" }}>
            <span className="field-label" style={{ marginBottom: 0 }}>
              เข้าสู่ระบบทันทีด้วยบัญชีนักท่องเที่ยวทดสอบ (3 User)
            </span>
            <span className="pill pill-jade mono">
              <ShieldCheckIcon width={12} height={12} />
              <span>Anti-Pumping Guard</span>
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: "0.45rem" }}>
            {QUICK_EXPLORERS.map((acc) => (
              <button
                key={acc.username}
                type="button"
                className="btn btn-outline btn-sm"
                style={{ justifyContent: "space-between", padding: "0.5rem 0.65rem" }}
                disabled={loading}
                onClick={() =>
                  submitAuth({ mode: "login", username: acc.username, password: acc.password })
                }
              >
                <span style={{ fontWeight: 700 }}>{acc.username}</span>
                <span className="muted" style={{ fontSize: "0.74rem" }}>{acc.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ borderTop: "1px solid var(--rule)", paddingTop: "0.85rem", display: "grid", gap: "0.75rem" }}>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button
              type="button"
              className={`chip ${mode === "login" ? "chip-ink-active" : ""}`}
              onClick={() => {
                setMode("login");
                setError(null);
              }}
            >
              เข้าสู่ระบบ
            </button>
            <button
              type="button"
              className={`chip ${mode === "register" ? "chip-ink-active" : ""}`}
              onClick={() => {
                setMode("register");
                setError(null);
              }}
            >
              สมัครบัญชี Explorer ใหม่
            </button>
          </div>

          <form onSubmit={handleFormSubmit} style={{ display: "grid", gap: "0.65rem" }}>
            {mode === "register" && (
              <div>
                <label className="field-label" htmlFor="modal-display-name">
                  ชื่อเล่น (Display Name)
                </label>
                <input
                  id="modal-display-name"
                  className="input"
                  placeholder="เช่น น้องมายด์ เชียงใหม่"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            )}

            <div className="split-2" style={{ gap: "0.6rem" }}>
              <div>
                <label className="field-label" htmlFor="modal-username">
                  ชื่อผู้ใช้ (a-z, 0-9)
                </label>
                <input
                  id="modal-username"
                  className="input mono"
                  placeholder="explorer1"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="modal-password">
                  รหัสผ่าน
                </label>
                <input
                  id="modal-password"
                  type="password"
                  className="input mono"
                  placeholder="••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            {error && (
              <div className="notice notice-crimson" style={{ marginTop: 0 }}>
                {error}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.15rem" }}>
              <Link href="/login" className="muted" style={{ fontSize: "0.8rem", textDecoration: "underline" }}>
                เข้าสู่ระบบ Host / Admin
              </Link>
              <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
                {loading
                  ? "กำลังเข้าสู่ระบบ..."
                  : mode === "register"
                    ? "สมัครและรับ Pass ทันที"
                    : "เข้าสู่ระบบและรับ Pass"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
