import { selectionOf, tabOf, useHash } from "../selection.ts";
import { useEffect, useMemo } from "react";
import { DetailPanel } from "./detail-panel.tsx";
import { KanbanPane } from "./kanban-pane.tsx";
import type { PlanStore } from "../plan-store.ts";
import type { PlanView } from "../plan-view.ts";
import { ProgressPane } from "./progress-pane.tsx";
import type { ReactNode } from "react";
import { ServicesPane } from "./services-pane.tsx";

interface PlanPanesProps {
  readonly store: PlanStore;
  readonly view: PlanView;
}

export function PlanPanes(props: PlanPanesProps): ReactNode {
  const { store, view } = props;
  const hash = useHash();
  const selection = useMemo(() => selectionOf(hash), [hash]);
  useEffect(() => {
    store.open(selection);
  }, [selection, store]);
  const tab = tabOf(hash);
  if (tab === "services") {
    return <ServicesPane />;
  }
  if (tab === "progress") {
    return <ProgressPane view={view} />;
  }
  return (
    <>
      <KanbanPane open={hash} view={view} />
      <DetailPanel detail={view.detail} facts={view.facts} waiting={view.waiting} />
    </>
  );
}
