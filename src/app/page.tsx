import Link from "next/link";
import { ExplorerLedger } from "@/components/ExplorerLedger";
import { ActivityIcon, ShieldCheckIcon, StoreIcon, WindIcon } from "@/components/Icons";
import { InstantPassDesk } from "@/components/InstantPassDesk";
import { getChiangMaiEnvironment } from "@/lib/environment";
import { listPulses } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [env, pulses] = await Promise.all([getChiangMaiEnvironment(), listPulses()]);

  return (
    <div style={{ display: "grid", gap: "1.75rem" }}>
      <section className="split-hero">
        <div className="sheet sheet-pad" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "1.25rem" }}>
          <div>
            <h1 className="page-title">Chiang Mai Pulse</h1>
            <p className="lead">
              ค้นหากิจกรรมท้องถิ่นและพื้นที่ลับในเชียงใหม่ผ่าน <strong>LINE OA</strong> โดยไม่ต้องติดตั้งแอป
              จับคู่แบบเรียลไทม์ด้วย AI ตามค่า <strong>PM2.5</strong> จริง และคำนวณระยะทางใน RAM เท่านั้น
            </p>
          </div>

          <div style={{ display: "grid", gap: "0.75rem", padding: "0.95rem 1rem", background: "var(--bg)", border: "1px solid var(--rule)", borderRadius: "6px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontWeight: 700, fontSize: "0.88rem" }}>
                <WindIcon />
                <span>Environment Snapshot • เชียงใหม่</span>
              </span>
              <span className={env.recommendIndoor ? "pill pill-amber" : "pill pill-jade"}>
                {env.recommendIndoor ? "PM2.5 สูง • แนะนำในร่ม" : "อากาศดี • เที่ยวได้ทุกโซน"}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "baseline", gap: "0.75rem", flexWrap: "wrap" }}>
              <span className="mono" style={{ fontSize: "1.75rem", fontWeight: 700 }}>
                {env.pm25} µg/m³
              </span>
              <span className="muted" style={{ fontSize: "0.8rem" }}>
                {env.source} (15-min cache)
              </span>
            </div>

            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
              <span className="pill pill-jade">
                <ShieldCheckIcon width={13} height={13} />
                <span>PDPA: Zero GPS Storage</span>
              </span>
              <span className="pill">งบดำเนินการ ≤ 100 THB / 100 Explorers</span>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            <Link href="/host" className="btn btn-outline">
              <StoreIcon />
              <span>เปิด Host Portal (เช็กอิน / สร้าง Pulse)</span>
            </Link>
            <Link href="/dashboard" className="btn btn-outline">
              <ActivityIcon />
              <span>เปิด Live Dashboard</span>
            </Link>
          </div>
        </div>

        <InstantPassDesk pulses={pulses} />
      </section>

      <ExplorerLedger pulses={pulses} recommendIndoor={env.recommendIndoor} />
    </div>
  );
}
