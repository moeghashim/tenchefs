import { BoardPanes } from "./board-panes.tsx";
import type { BoardStore } from "../../../app/modules/board/index.ts";
import { DashboardsPane } from "../dashboards/dashboards-pane.tsx";
import type { PlanRoute } from "../selection.ts";
import type { ReactNode } from "react";

interface PlanPanesProps {
  readonly route: PlanRoute;
  readonly store: BoardStore;
}
export function PlanPanes(props: PlanPanesProps): ReactNode {
  if (props.route.tab === "dashboards") {
    return <DashboardsPane store={props.store} id={props.route.dashboard} />;
  }
  return <BoardPanes route={props.route} />;
}
