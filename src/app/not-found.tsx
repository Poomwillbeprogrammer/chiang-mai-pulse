import Link from "next/link";
import { CompassIcon } from "@/components/Icons";

export default function NotFound() {
  return (
    <section className="sheet sheet-pad" style={{ maxWidth: 560, margin: "2rem auto" }}>
      <h1 className="page-title" style={{ fontSize: "1.75rem" }}>
        ไม่พบหน้าที่ต้องการ
      </h1>
      <p className="lead" style={{ marginTop: "0.5rem" }}>
        เส้นทางนี้อาจถูกย้ายหรือไม่มีอยู่ในระบบ Chiang Mai Pulse
      </p>
      <div style={{ marginTop: "1.25rem", display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
        <Link href="/" className="btn btn-primary">
          <CompassIcon />
          <span>กลับหน้า Explorer Pulses</span>
        </Link>
        <Link href="/host" className="btn btn-outline">
          <span>เปิด Host Portal</span>
        </Link>
      </div>
    </section>
  );
}
