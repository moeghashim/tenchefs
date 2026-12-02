import { Pane, PaneHeader } from "../../../app/modules/design-system/layout.tsx";
import { EnvironmentGrid } from "./environment-grid.tsx";
import { PlanTabs } from "./plan-tabs.tsx";
import type { ReactNode } from "react";
import { StateLegend } from "./state-legend.tsx";
import { TEXT } from "./text.ts";

export function ServicesPane(): ReactNode {
  return (
    <Pane>
      <PaneHeader description={TEXT.servicesIntro} sans title={TEXT.services}>
        <PlanTabs tab="services" />
      </PaneHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        <StateLegend />
        <EnvironmentGrid />
      </div>
    </Pane>
  );
}
