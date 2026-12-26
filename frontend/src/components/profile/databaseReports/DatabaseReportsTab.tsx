import { AccountStatus } from "../shared/AccountStatus";
import { useFrameSession } from "../shared/useFrameSession";

import { openDatabaseReportsSession } from "./databaseReportsApi";

import { GlassCard } from "@/components/ui/GlassCard";
import { ComputerSimulator } from "@/components/ui/computer_simulator/ComputerSimulator";
import "./databaseReportsTab.css";

export function DatabaseReportsTab() {
  const { data, error, loading, refresh } = useFrameSession(
    openDatabaseReportsSession,
  );

  if (!data) {
    return (
      <GlassCard variant="container_compact_6xl">
        <AccountStatus
          error={error ? "اتصال به گزارش‌های دیتابیس برقرار نشد." : undefined}
          loading={loading}
          retry={() => void refresh()}
        />
      </GlassCard>
    );
  }

  return (
    <div className="account-workspace__stack database-reports-tab">
      {[
        { title: "DQD", src: data.dqd },
        { title: "Achilles", src: data.achilles },
        { title: "Ares", src: data.ares && `${data.ares}#/network/overview` },
      ].map(({ title, src }) => src && (
        <section
          key={title}
          aria-label={title}
          className="account-workspace__section"
        >
          <h2 lang="en">{title}</h2>
          <ComputerSimulator
            fullscreen
            fixedRatio={16 / 9}
            frame={{
              src,
              viewportWidth: 1280,
              sandbox:
                "allow-same-origin allow-scripts allow-forms allow-downloads",
            }}
            title={title}
          />
        </section>
      ))}
    </div>
  );
}
