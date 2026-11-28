"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRightIcon, TicketIcon } from "@/components/Icons";
import { Pulse } from "@/types/domain";

const DISTRICTS = ["ทุกย่าน", "นิมมาน", "คูเมือง", "สันติธรรม", "ช้างม่อย", "วัดเกต", "สุเทพ", "แม่ริม"];

export function ExplorerLedger({
  pulses,
  recommendIndoor,
}: {
  pulses: Pulse[];
  recommendIndoor: boolean;
}) {
  const [settingFilter, setSettingFilter] = useState<"all" | "indoor" | "outdoor">("all");
  const [districtFilter, setDistrictFilter] = useState("ทุกย่าน");
  const [search, setSearch] = useState("");
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [rowPasses, setRowPasses] = useState<Record<string, string>>({});
  const [rowError, setRowError] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pulses
      .filter((p) => (settingFilter === "all" ? true : p.setting === settingFilter))
      .filter((p) => (districtFilter === "ทุกย่าน" ? true : p.district === districtFilter))
      .filter((p) =>
        q
          ? `${p.title} ${p.description} ${p.passPerk} ${p.district} ${p.category}`
              .toLowerCase()
              .includes(q)
          : true
      )
      .sort((a, b) => {
        if (recommendIndoor && a.setting !== b.setting) {
          return a.setting === "indoor" ? -1 : 1;
        }
        return 0;
      });
  }, [pulses, settingFilter, districtFilter, search, recommendIndoor]);

  async function claimForRow(pulseId: string) {
    setClaimingId(pulseId);
    setRowError((prev) => ({ ...prev, [pulseId]: "" }));
    try {
      const res = await fetch("/api/passes/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pulseId, explorerId: `ledger-${Date.now()}` }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRowError((prev) => ({ ...prev, [pulseId]: data.error ?? "ออก Pass ไม่สำเร็จ" }));
      } else {
        setRowPasses((prev) => ({ ...prev, [pulseId]: data.pass.signature }));
      }
    } catch {
      setRowError((prev) => ({ ...prev, [pulseId]: "เชื่อมต่อ API ไม่สำเร็จ" }));
    } finally {
      setClaimingId(null);
    }
  }

  return (
    <section style={{ display: "grid", gap: "0.9rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <h2 className="section-title">
            Chiang Mai Pulse Directory ({filtered.length}/{pulses.length})
          </h2>
          <p className="muted" style={{ margin: "0.2rem 0 0", fontSize: "0.86rem" }}>
            {recommendIndoor
              ? "จัดเรียงกิจกรรมในร่ม (Indoor) ขึ้นก่อนตามค่า PM2.5 ปัจจุบัน"
              : "สภาพอากาศดี แสดงครบทั้งกิจกรรมในร่มและกลางแจ้ง"}
          </p>
        </div>

        <div style={{ width: "min(280px, 100%)" }}>
          <input
            type="search"
            className="input"
            placeholder="ค้นหาชื่อกิจกรรม, คาเฟ่, เวิร์กชอป..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="ค้นหา Pulse"
          />
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.65rem" }}>
        <div className="chip-row" role="group" aria-label="กรองตามพื้นที่">
          {(["all", "indoor", "outdoor"] as const).map((val) => (
            <button
              key={val}
              type="button"
              className={`chip ${settingFilter === val ? "chip-active" : ""}`}
              onClick={() => setSettingFilter(val)}
            >
              {val === "all" ? "ทุกพื้นที่" : val === "indoor" ? "Indoor (ในร่ม)" : "Outdoor (กลางแจ้ง)"}
            </button>
          ))}
        </div>

        <div className="chip-row" role="group" aria-label="กรองตามย่าน">
          {DISTRICTS.map((d) => (
            <button
              key={d}
              type="button"
              className={`chip ${districtFilter === d ? "chip-active" : ""}`}
              onClick={() => setDistrictFilter(d)}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <div className="ledger">
        <div className="ledger-head">
          <span>พื้นที่ / ย่าน</span>
          <span>Pulse & รายละเอียด</span>
          <span>สิทธิ์ Pass</span>
          <span style={{ textAlign: "right" }}>สิทธิ์คงเหลือ</span>
          <span style={{ textAlign: "right" }}>ดำเนินการ</span>
        </div>

        {filtered.length === 0 ? (
          <div style={{ padding: "2rem", textAlign: "center" }} className="muted">
            ไม่พบ Pulse ที่ตรงกับตัวกรอง ลองเปลี่ยนย่านหรือคำค้นหา
          </div>
        ) : (
          filtered.map((pulse) => {
            const remaining = Math.max(0, pulse.maxPasses - pulse.claimedPasses);
            const code = rowPasses[pulse.id];
            const err = rowError[pulse.id];
            return (
              <article key={pulse.id} className="ledger-row">
                <div style={{ display: "grid", gap: "0.35rem", alignContent: "start" }}>
                  <span className={pulse.setting === "indoor" ? "pill pill-jade" : "pill pill-amber"}>
                    {pulse.setting === "indoor" ? "Indoor" : "Outdoor"}
                  </span>
                  <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>{pulse.district}</span>
                  <span className="mono muted" style={{ fontSize: "0.76rem" }}>
                    {pulse.startsAt}–{pulse.endsAt}
                  </span>
                </div>

                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.98rem", color: "var(--ink)" }}>
                    {pulse.title}
                  </div>
                  <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.85rem" }}>
                    {pulse.description}
                  </p>
                  {code && (
                    <div className="pass-stamp" style={{ marginTop: "0.6rem", padding: "0.55rem 0.75rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                      <div>
                        <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--jade)" }}>
                          PASS:{" "}
                        </span>
                        <span className="mono" style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                          {code}
                        </span>
                      </div>
                      <Link href={`/host?code=${code}`} className="btn btn-jade btn-sm">
                        <span>เช็กอินที่ Host</span>
                        <ArrowRightIcon />
                      </Link>
                    </div>
                  )}
                  {err && <div className="notice notice-crimson">{err}</div>}
                </div>

                <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--ink)" }}>
                  {pulse.passPerk}
                </div>

                <div className="mono" style={{ textAlign: "right", fontWeight: 700, fontSize: "0.9rem" }}>
                  {remaining}/{pulse.maxPasses}
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => claimForRow(pulse.id)}
                    disabled={claimingId === pulse.id || remaining === 0}
                  >
                    <TicketIcon width={14} height={14} />
                    <span>{claimingId === pulse.id ? "กำลังออก..." : "รับ Pass"}</span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
