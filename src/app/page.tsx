import { ExplorerLedger } from "@/components/ExplorerLedger";
import { getChiangMaiEnvironment } from "@/lib/environment";
import { selectHeroSpotlights } from "@/lib/spotlight";
import { listHosts, listPulses } from "@/lib/store";
import { computeHybridCrowdScore, getChiangMaiTraffic } from "@/lib/traffic";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [env, pulses, traffic, hosts] = await Promise.all([
    getChiangMaiEnvironment(),
    listPulses(),
    getChiangMaiTraffic(),
    listHosts(),
  ]);

  const enrichedPulses = pulses.map((pulse) => {
    const crowd = computeHybridCrowdScore(pulse, traffic);
    return {
      ...pulse,
      crowdLevel: crowd.level,
      crowdScore: crowd.score,
    };
  });

  const spotlights = selectHeroSpotlights(enrichedPulses, hosts, env, 8);

  return (
    <ExplorerLedger
      pulses={enrichedPulses}
      env={env}
      traffic={traffic}
      spotlights={spotlights}
    />
  );
}
