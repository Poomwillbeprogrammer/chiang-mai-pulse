import { getChiangMaiEnvironment } from "@/lib/environment";
import { SAMPLE_PULSES } from "@/data/pulses";

export default async function HomePage() {
  const env = await getChiangMaiEnvironment();

  return (
    <main style={{ maxWidth: 800, margin: "0 auto" }}>
      <h1>Chiang Mai Pulse</h1>
      <p style={{ color: "#94a3b8" }}>
        Smart City Discovery & Footfall Platform — LINE OA + Real Chiang Mai Data + ≤ 100 THB/mo
      </p>

      <section style={{ padding: "1rem", borderRadius: 12, background: "#1e293b", marginTop: "1.5rem" }}>
        <h2 style={{ marginTop: 0 }}>Live Environment Snapshot</h2>
        <p>
          <strong>PM2.5:</strong> {env.pm25} µg/m³ ({env.aqiCategory}) —{" "}
          {env.recommendIndoor ? "แนะนำกิจกรรมในร่ม (Indoor)" : "อากาศดี เที่ยวได้ทั้งในร่ม/กลางแจ้ง"}
        </p>
        <small style={{ color: "#94a3b8" }}>Source: {env.source}</small>
      </section>

      <section style={{ marginTop: "1.5rem" }}>
        <h2>Active Pulses ({SAMPLE_PULSES.length})</h2>
        <div style={{ display: "grid", gap: "1rem" }}>
          {SAMPLE_PULSES.map((pulse) => (
            <div key={pulse.id} style={{ padding: "1rem", borderRadius: 12, background: "#1e293b" }}>
              <h3 style={{ margin: "0 0 0.25rem 0" }}>{pulse.title}</h3>
              <p style={{ margin: "0 0 0.5rem 0", color: "#cbd5e1" }}>{pulse.description}</p>
              <small style={{ color: "#38bdf8" }}>
                {pulse.district} • {pulse.setting.toUpperCase()} • {pulse.startsAt}-{pulse.endsAt} • Pass: {pulse.passPerk}
              </small>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
