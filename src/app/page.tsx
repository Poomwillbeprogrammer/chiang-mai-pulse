import { ExplorerLedger } from "@/components/ExplorerLedger";
import { getChiangMaiEnvironment } from "@/lib/environment";
import { listPulses } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [env, pulses] = await Promise.all([getChiangMaiEnvironment(), listPulses()]);

  return <ExplorerLedger pulses={pulses} env={env} />;
}
