import { WorkspaceColumn, WorkspaceMain } from "../../../app/modules/design-system/layout.tsx";
import { PlanPanes } from "./plan-panes.tsx";
import type { PlanStore } from "../plan-store.ts";
import type { PlanView } from "../plan-view.ts";
import type { ReactNode } from "react";

interface PlanMainProps {
  readonly sidebarOpen: boolean;
  readonly store: PlanStore;
  readonly view: PlanView;
}

export function PlanMain(props: PlanMainProps): ReactNode {
  return (
    <WorkspaceColumn sidebarOpen={props.sidebarOpen}>
      <WorkspaceMain>
        <PlanPanes store={props.store} view={props.view} />
      </WorkspaceMain>
    </WorkspaceColumn>
  );
}
