import type { Layout } from "../../../app/modules/layout/index.ts";
import { PlanMain } from "./plan-main.tsx";
import { PlanSidebar } from "./plan-sidebar.tsx";
import type { PlanStore } from "../plan-store.ts";
import type { ReactNode } from "react";
import { Workspace } from "../../../app/modules/design-system/layout.tsx";
import { useSyncExternalStore } from "react";

interface PlanAppProps {
  readonly store: PlanStore;
  readonly layout: Layout;
}

export function PlanApp(props: PlanAppProps): ReactNode {
  const { layout, store } = props;
  const view = useSyncExternalStore(store.subscribe, store.view);
  const shown = useSyncExternalStore(layout.subscribe, layout.snapshot);
  const handleToggle = layout.toggleSidebar;
  return (
    <Workspace onToggleSidebar={handleToggle} sidebarOpen={shown.sidebar}>
      <PlanSidebar channels={view.channels} layout={layout} shown={shown} />
      <PlanMain sidebarOpen={shown.sidebar} store={store} view={view} />
    </Workspace>
  );
}
