"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRightIcon, ShieldCheckIcon, StoreIcon } from "@/components/Icons";
import { SessionUser } from "@/types/domain";

interface QuickFillOption {
  label: string;
  roleTag: string;
  pillClass: string;
  username: string;
  password: string;
  description: string;
}

const QUICK_FILL_ACCOUNTS: QuickFillOption[] = [
  {
    label: "Chiang Mai City Admin",
    roleTag: "Admin",
    pillClass: "pill-terracotta",
    username: "admin",
    password: "admin2026",
    description: "ดู PDPA Audit Log, อนุมัติ Verified Host และสร้างพิกัดลับแทนทุก Host",
  },
  {
    label: "Nimman Soi 9 Slow Bar",
    roleTag: "Verified Host · Free",
    pillClass: "pill-jade",
    username: "nimman",
    password: "host2026",
    description: "Host ที่รับรองแล้ว (แพ็กเกจ Free) — ทดสอบ Quota Gate 402 และอัปเกรด Pro",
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

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleQuickFill(acc: QuickFillOption) {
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
        body: JSON.stringify({ username, password }),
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
        safeNext ?? (user.role === "admin" ? "/dashboard" : "/host");

      router.push(destination);
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: "560px", margin: "1rem auto", display: "grid", gap: "1.25rem" }}>
      <section style={{ borderBottom: "1px solid var(--rule)", paddingBottom: "0.95rem" }}>
        <h1 className="page-title">เข้าสู่ระบบ Host / Admin</h1>
        <p className="lead" style={{ marginTop: "0.35rem" }}>
          นักท่องเที่ยว (Explorer) ใช้งานหน้าค้นหาและแผนที่ PM2.5 ได้ทันทีโดยไม่ต้องล็อกอิน — ส่วนนี้สำหรับ Host และ Chiang Mai City Admin เท่านั้น
        </p>
      </section>

      <section className="sheet sheet-pad">
        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.9rem" }}>
          <div>
            <label className="field-label" htmlFor="login-username">
              ชื่อผู้ใช้ (Username)
            </label>
            <input
              id="login-username"
              className="input mono"
              autoComplete="username"
              placeholder="admin / nimman / demo"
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
              กลับหน้า Explorer
            </Link>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <span>{loading ? "กำลังตรวจสอบสิทธิ์..." : "เข้าสู่ระบบ"}</span>
              <ArrowRightIcon />
            </button>
          </div>
        </form>
      </section>

      <section className="ledger">
        <div style={{ padding: "0.85rem 1.15rem", borderBottom: "1px solid var(--rule)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "1rem" }}>
            <ShieldCheckIcon />
            <span>บัญชีทดสอบแบบคลิกเดียว (Quick-Fill Demo)</span>
          </h2>
          <span className="mono muted" style={{ fontSize: "0.76rem" }}>HMAC-SHA256 HttpOnly Cookie</span>
        </div>

        <div style={{ display: "grid" }}>
          {QUICK_FILL_ACCOUNTS.map((acc, idx) => (
            <div
              key={acc.username}
              style={{
                padding: "0.85rem 1.15rem",
                borderBottom: idx < QUICK_FILL_ACCOUNTS.length - 1 ? "1px solid var(--rule)" : "none",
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
