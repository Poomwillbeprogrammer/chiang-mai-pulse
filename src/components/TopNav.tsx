"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ActivityIcon, CompassIcon, StoreIcon } from "@/components/Icons";

const NAV_ITEMS = [
  { href: "/", label: "Explorer Pulses", icon: CompassIcon },
  { href: "/host", label: "Host Portal", icon: StoreIcon },
  { href: "/dashboard", label: "Live Dashboard", icon: ActivityIcon },
];

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand">
          <span className="brand-mark">
            <CompassIcon width={14} height={14} />
          </span>
          <span>Chiang Mai Pulse</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`nav-link ${active ? "nav-link-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon width={15} height={15} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
