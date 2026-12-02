import { Array as Arr, pipe } from "effect";
import { Pane, PaneHeader } from "../../../app/modules/design-system/layout.tsx";
import { Notice } from "../../../app/modules/design-system/content.tsx";
import { PlanTabs } from "./plan-tabs.tsx";
import type { PlanView } from "../plan-view.ts";
import { ProgressLayer } from "./progress-layer.tsx";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";

interface ProgressPaneProps {
  readonly view: PlanView;
}

export function ProgressPane(props: ProgressPaneProps): ReactNode {
  const { view } = props;
  return (
    <Pane>
      <PaneHeader description={TEXT.progressIntro} sans title={TEXT.progress}>
        <PlanTabs tab="progress" />
      </PaneHeader>
      {view.prd === "failed" && <Notice>{TEXT.prdFailed}</Notice>}
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
        {pipe(
          view.progress,
          Arr.map((layer) => <ProgressLayer key={layer.number} layer={layer} />),
        )}
        <p className="text-xs text-muted-foreground">{TEXT.progressNote}</p>
      </div>
    </Pane>
  );
}
