"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRightIcon, ShieldCheckIcon, StoreIcon, TicketIcon } from "@/components/Icons";
import { SessionUser } from "@/types/domain";

interface QuickFillOption {
  label: string;
  roleTag: string;
  pillClass: string;
  username: string;
  password: string;
  description: string;
}

const EXPLORER_TEST_ACCOUNTS: QuickFillOption[] = [
  {
    label: "Ploy (นิมมาน)",
    roleTag: "Explorer 1",
    pillClass: "pill-jade",
    username: "explorer1",
    password: "pass2026",
    description: "บัญชีนักท่องเที่ยวทดสอบ #1 — กดรับ Pass ได้ทันที (1 สิทธิ์/พิกัดลับ)",
  },
  {
    label: "Ton (คูเมือง)",
    roleTag: "Explorer 2",
    pillClass: "pill-jade",
    username: "explorer2",
    password: "pass2026",
    description: "บัญชีนักท่องเที่ยวทดสอบ #2 — ใช้ทดสอบแยกสิทธิ์คนละบัญชีไม่ชนกัน",
  },
  {
    label: "Mint (ช้างม่อย)",
    roleTag: "Explorer 3",
    pillClass: "pill-jade",
    username: "explorer3",
    password: "pass2026",
    description: "บัญชีนักท่องเที่ยวทดสอบ #3 — ทดสอบ Rate Limit 5 Pass/ชั่วโมง",
  },
];

const STAFF_TEST_ACCOUNTS: QuickFillOption[] = [
  {
    label: "Chiang Mai City Admin",
    roleTag: "Admin",
    pillClass: "pill-terracotta",
    username: "admin",
    password: "admin2026",
    description: "ดู Cost Meter, PDPA Audit Log, อนุมัติ Verified Host และสร้างพิกัดลับแทนทุก Host",
  },
  {
    label: "Nimman Soi 9 Slow Bar",
    roleTag: "Verified Host · Free",
    pillClass: "pill-jade",
    username: "nimman",
    password: "host2026",
    description: "Host ที่รับรองแล้ว (แพ็กเกจ Free) — ทดสอบ Quota Gate 402 และอัปเกรด Pro/City Partner",
  },
  {
    label: "Unverified Pop-up Account",
    roleTag: "Unverified Host",
    pillClass: "pill-amber",
    username: "demo",
    password: "demo2026",
    description: "ทดสอบ Verified Gate 403 และส่งคำขอรับรอง Host ไปยังคิว Admin",
  },
];

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");

  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleQuickFill(acc: QuickFillOption) {
    setMode("login");
    setUsername(acc.username);
    setPassword(acc.password);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          username,
          password,
          ...(mode === "register" && displayName ? { displayName } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }

      const user = data.user as SessionUser;
      window.dispatchEvent(new Event("painaidee-auth-change"));

      const safeNext =
        nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
          ? nextParam
          : null;

      const destination =
        safeNext ??
        (user.role === "admin"
          ? "/dashboard"
          : user.role === "host"
            ? "/host"
            : "/");

      router.push(destination);
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: "600px", margin: "1rem auto", display: "grid", gap: "1.25rem" }}>
      <section style={{ borderBottom: "1px solid var(--rule)", paddingBottom: "0.95rem" }}>
        <h1 className="page-title">เข้าสู่ระบบ Painaidee_CNX</h1>
        <p className="lead" style={{ marginTop: "0.35rem" }}>
          นักท่องเที่ยว (Explorer) สำรวจและค้นหาพิกัดลับได้ฟรีทันที — เข้าสู่ระบบเมื่อต้องการกดรับ Pass (ป้องกันการปั๊มสิทธิ์) หรือจัดการร้านค้าสำหรับ Host / Admin
        </p>
      </section>

      <section className="sheet sheet-pad">
        <div style={{ display: "flex", gap: "0.45rem", marginBottom: "0.9rem" }}>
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
              setUsername("");
              setPassword("");
              setError(null);
            }}
          >
            สมัครบัญชี Explorer ใหม่
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.9rem" }}>
          {mode === "register" && (
            <div>
              <label className="field-label" htmlFor="login-display-name">
                ชื่อแสดงผล (Display Name)
              </label>
              <input
                id="login-display-name"
                className="input"
                placeholder="เช่น น้องมายด์ เชียงใหม่"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="login-username">
              ชื่อผู้ใช้ (Username)
            </label>
            <input
              id="login-username"
              className="input mono"
              autoComplete="username"
              placeholder="explorer1 / admin / nimman / demo"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="field-label" htmlFor="login-password">
              รหัสผ่าน (Password)
            </label>
            <input
              id="login-password"
              type="password"
              className="input mono"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div className="notice notice-crimson" style={{ marginTop: 0 }}>
              <div style={{ fontWeight: 700, marginBottom: "0.15rem" }}>AUTHENTICATION FAILED</div>
              <div>{error}</div>
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap", marginTop: "0.2rem" }}>
            <Link href="/" className="btn btn-outline">
              กลับหน้าสำรวจพิกัดลับ
            </Link>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <span>
                {loading
                  ? "กำลังตรวจสอบสิทธิ์..."
                  : mode === "register"
                    ? "สมัครบัญชี Explorer"
                    : "เข้าสู่ระบบ"}
              </span>
              <ArrowRightIcon />
            </button>
          </div>
        </form>
      </section>

      {/* Explorer Test Accounts (3 Users) */}
      <section className="ledger">
        <div style={{ padding: "0.85rem 1.15rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "1rem" }}>
            <TicketIcon />
            <span>บัญชีทดสอบนักท่องเที่ยว (Explorer · 3 User)</span>
          </h2>
          <span className="mono muted" style={{ fontSize: "0.76rem" }}>1 Pass / พิกัดลับ</span>
        </div>

        <div style={{ display: "grid" }}>
          {EXPLORER_TEST_ACCOUNTS.map((acc, idx) => (
            <div
              key={acc.username}
              style={{
                padding: "0.85rem 1.15rem",
                borderBottom: idx < EXPLORER_TEST_ACCOUNTS.length - 1 ? "1px solid var(--rule)" : "none",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.85rem",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "grid", gap: "0.25rem", flex: "1 1 260px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.9rem" }}>{acc.label}</strong>
                  <span className={`pill ${acc.pillClass}`}>{acc.roleTag}</span>
                </div>
                <div className="muted" style={{ fontSize: "0.8rem" }}>{acc.description}</div>
                <div className="mono muted" style={{ fontSize: "0.76rem" }}>
                  {acc.username} / {acc.password}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleQuickFill(acc)}
              >
                กรอกบัญชีนี้
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Host & Admin Test Accounts */}
      <section className="ledger">
        <div style={{ padding: "0.85rem 1.15rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "1rem" }}>
            <ShieldCheckIcon />
            <span>บัญชีทดสอบร้านค้าและแอดมิน (Host / Admin)</span>
          </h2>
          <span className="mono muted" style={{ fontSize: "0.76rem" }}>HMAC-SHA256 HttpOnly Cookie</span>
        </div>

        <div style={{ display: "grid" }}>
          {STAFF_TEST_ACCOUNTS.map((acc, idx) => (
            <div
              key={acc.username}
              style={{
                padding: "0.85rem 1.15rem",
                borderBottom: idx < STAFF_TEST_ACCOUNTS.length - 1 ? "1px solid var(--rule)" : "none",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.85rem",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "grid", gap: "0.25rem", flex: "1 1 260px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                  <StoreIcon width={14} height={14} />
                  <strong style={{ fontSize: "0.9rem" }}>{acc.label}</strong>
                  <span className={`pill ${acc.pillClass}`}>{acc.roleTag}</span>
                </div>
                <div className="muted" style={{ fontSize: "0.8rem" }}>{acc.description}</div>
                <div className="mono muted" style={{ fontSize: "0.76rem" }}>
                  {acc.username} / {acc.password}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleQuickFill(acc)}
              >
                กรอกบัญชีนี้
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="sheet sheet-pad">กำลังโหลดหน้าเข้าสู่ระบบ...</div>}>
      <LoginContent />
    </Suspense>
  );
}
