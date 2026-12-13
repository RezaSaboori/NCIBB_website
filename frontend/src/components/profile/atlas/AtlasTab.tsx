import { AccountStatus } from "../shared/AccountStatus";

import { useAtlasSession } from "./useAtlasSession";

import { GlassCard } from "@/components/ui/GlassCard";
import { ComputerSimulator } from "@/components/ui/computer_simulator/ComputerSimulator";
import "./atlasTab.css";

export function AtlasTab() {
  const { data: url, error, loading, refresh } = useAtlasSession();

  if (url) {
    return (
      <ComputerSimulator
        fullscreen
        fixedRatio={16 / 9}
        frame={{
          src: url,
          viewportWidth: 1280,
          sandbox:
            "allow-same-origin allow-scripts allow-forms allow-downloads",
        }}
        title="OHDSI ATLAS"
      />
    );
  }

  return (
    <GlassCard variant="container_compact_6xl">
      <AccountStatus
        error={error ? "اتصال به اطلس برقرار نشد." : undefined}
        loading={loading}
        retry={() => void refresh()}
      />
    </GlassCard>
  );
}
