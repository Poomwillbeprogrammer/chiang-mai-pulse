"use client";

import Link from "next/link";
import { CompassIcon } from "@/components/Icons";
import { useLanguage } from "@/lib/i18n";

export default function NotFound() {
  const { isEn } = useLanguage();

  return (
    <section className="sheet sheet-pad" style={{ maxWidth: 560, margin: "2rem auto" }}>
      <h1 className="page-title" style={{ fontSize: "1.75rem" }}>
        {isEn ? "Page not found" : "ไม่พบหน้าที่ต้องการ"}
      </h1>
      <p className="lead" style={{ marginTop: "0.5rem" }}>
        {isEn
          ? "This path may have moved or does not exist in Painaidee_CNX."
          : "เส้นทางนี้อาจถูกย้ายหรือไม่มีอยู่ในระบบ Painaidee_CNX"}
      </p>
      <div style={{ marginTop: "1.25rem", display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
        <Link href="/" className="btn btn-primary">
          <CompassIcon />
          <span>{isEn ? "Back to Explore Hidden Gems" : "กลับหน้าสำรวจพิกัดลับ"}</span>
        </Link>
        <Link href="/host" className="btn btn-outline">
          <span>{isEn ? "Open Host Portal" : "เปิดพอร์ทัลร้านค้า"}</span>
        </Link>
      </div>
    </section>
  );
}
