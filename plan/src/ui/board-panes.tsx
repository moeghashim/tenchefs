import { useEffect, useSyncExternalStore } from "react";
import { DetailPanel } from "./detail-panel.tsx";
import { KanbanPane } from "./kanban-pane.tsx";
import type { PlanRoute } from "../selection.ts";
import { ProgressPane } from "./progress-pane.tsx";
import type { ReactNode } from "react";
import { ServicesPane } from "./services-pane.tsx";
import { openHref } from "../selection.ts";
import { sharedPlanStore } from "../plan-store.ts";

interface BoardPanesProps {
  readonly route: PlanRoute;
}

export function BoardPanes(props: BoardPanesProps): ReactNode {
  const { selected, tab } = props.route;
  const store = sharedPlanStore();
  const view = useSyncExternalStore(store.subscribe, store.view);
  useEffect(() => {
    store.open(selected);
  }, [selected, store]);
  if (tab === "services") {
    return <ServicesPane />;
  }
  if (tab === "progress") {
    return <ProgressPane view={view} />;
  }
  return (
    <>
      <KanbanPane open={openHref(selected)} view={view} />
      <DetailPanel detail={view.detail} facts={view.facts} waiting={view.waiting} />
    </>
  );
}
