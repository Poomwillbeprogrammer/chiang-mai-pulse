import { ExplorerLedger } from "@/components/ExplorerLedger";
import { getChiangMaiEnvironment } from "@/lib/environment";
import { listPulses } from "@/lib/store";
import { computeHybridCrowdScore, getChiangMaiTraffic } from "@/lib/traffic";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [env, pulses, traffic] = await Promise.all([
    getChiangMaiEnvironment(),
    listPulses(),
    getChiangMaiTraffic(),
  ]);

  const enrichedPulses = pulses.map((pulse) => {
    const crowd = computeHybridCrowdScore(pulse, traffic);
    return {
      ...pulse,
      crowdLevel: crowd.level,
      crowdScore: crowd.score,
    };
  });

  return <ExplorerLedger pulses={enrichedPulses} env={env} traffic={traffic} />;
}
