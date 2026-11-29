"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ActivityIcon, CompassIcon, GlobeIcon, ShieldCheckIcon, StoreIcon } from "@/components/Icons";
import { useLanguage } from "@/lib/i18n";
import { SessionUser } from "@/types/domain";

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { isEn, toggleLocale } = useLanguage();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.authenticated ? (data.user as SessionUser) : null);
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession, pathname]);

  useEffect(() => {
    const handler = () => {
      loadSession();
    };
    window.addEventListener("painaidee-auth-change", handler);
    return () => window.removeEventListener("painaidee-auth-change", handler);
  }, [loadSession]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      window.dispatchEvent(new Event("painaidee-auth-change"));
      if (pathname.startsWith("/host")) {
        router.push("/");
      }
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand">
          <img
            src="/images/logo.png"
            alt="Painaidee_CNX"
            style={{ height: "38px", width: "auto", objectFit: "contain", display: "block" }}
          />
          <span>Painaidee_CNX</span>
        </Link>

        <nav className="nav-links" aria-label={isEn ? "Primary navigation" : "เมนูหลัก"}>
          <Link
            href="/"
            className={`nav-link ${pathname === "/" ? "nav-link-active" : ""}`}
            aria-current={pathname === "/" ? "page" : undefined}
          >
            <CompassIcon width={15} height={15} />
            <span>{isEn ? "Explore" : "สำรวจพิกัดลับ"}</span>
          </Link>

          <Link
            href="/dashboard"
            className={`nav-link ${pathname === "/dashboard" ? "nav-link-active" : ""}`}
            aria-current={pathname === "/dashboard" ? "page" : undefined}
          >
            <ActivityIcon width={15} height={15} />
            <span>{isEn ? "Dashboard" : "แดชบอร์ดเรียลไทม์"}</span>
          </Link>

          {user ? (
            <>
              {(user.role === "host" || user.role === "admin") && (
                <Link
                  href="/host"
                  className={`nav-link ${pathname === "/host" ? "nav-link-active" : ""}`}
                  aria-current={pathname === "/host" ? "page" : undefined}
                >
                  <StoreIcon width={15} height={15} />
                  <span>{isEn ? "Host Portal" : "พอร์ทัลร้านค้า"}</span>
                </Link>
              )}

              <span
                className={`pill ${
                  user.role === "admin"
                    ? "pill-terracotta"
                    : user.role === "host"
                      ? "pill-jade"
                      : ""
                }`}
                style={{ marginLeft: "0.25rem" }}
              >
                <ShieldCheckIcon width={13} height={13} />
                <span>
                  {user.role === "admin"
                    ? "Admin"
                    : user.role === "host"
                      ? "Host"
                      : "Explorer"}
                  : {user.username}
                </span>
              </span>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? "..." : isEn ? "Sign Out" : "ออกจากระบบ"}
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className={`nav-link ${pathname === "/login" ? "nav-link-active" : ""}`}
              style={{ borderColor: "var(--rule-strong)" }}
              aria-current={pathname === "/login" ? "page" : undefined}
            >
              <StoreIcon width={15} height={15} />
              <span>{isEn ? "Sign In" : "เข้าสู่ระบบ"}</span>
            </Link>
          )}
        </nav>

        <button
          type="button"
          className="lang-toggle"
          onClick={toggleLocale}
          aria-label={isEn ? "Switch language to Thai" : "เปลี่ยนภาษาเป็นภาษาอังกฤษ"}
          title={isEn ? "Switch to Thai (ภาษาไทย)" : "Switch to English"}
        >
          <GlobeIcon width={14} height={14} />
          <span className={`lang-opt ${!isEn ? "lang-opt-active" : ""}`}>TH</span>
          <span className={`lang-opt ${isEn ? "lang-opt-active" : ""}`}>EN</span>
        </button>
      </div>
    </header>
  );
}
