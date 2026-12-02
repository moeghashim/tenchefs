import { Pane, PaneHeader } from "../../../app/modules/design-system/layout.tsx";
import { KanbanBoard } from "./kanban-board.tsx";
import { PlanTabs } from "./plan-tabs.tsx";
import type { PlanView } from "../plan-view.ts";
import type { ReactNode } from "react";
import { SourceNotices } from "./source-notices.tsx";
import { TEXT } from "./text.ts";

interface KanbanPaneProps {
  readonly open: string;
  readonly view: PlanView;
}

export function KanbanPane(props: KanbanPaneProps): ReactNode {
  const { view } = props;
  return (
    <Pane>
      <PaneHeader description={TEXT.intro} sans title={TEXT.plan}>
        <PlanTabs tab="kanban" />
      </PaneHeader>
      <SourceNotices board={view.board} github={view.github} />
      <KanbanBoard open={props.open} view={view} />
    </Pane>
  );
}
