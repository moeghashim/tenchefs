import { selectionOf, useHash } from "../selection.ts";
import { useEffect, useMemo } from "react";
import { DetailPanel } from "./detail-panel.tsx";
import { KanbanPane } from "./kanban-pane.tsx";
import type { PlanStore } from "../plan-store.ts";
import type { PlanView } from "../plan-view.ts";
import type { ReactNode } from "react";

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
  return (
    <>
      <KanbanPane open={hash} view={view} />
      <DetailPanel detail={view.detail} facts={view.facts} waiting={view.waiting} />
    </>
  );
}
