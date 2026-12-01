import { useCallback, useContext, useSyncExternalStore } from "react";
import { LandingContext } from "../../landing/index.ts";
import type { Layout } from "../../layout/index.ts";
import type { PanelEdgeParts } from "../../design-system/layout.tsx";
import { isNarrowWindow } from "./narrow-window.ts";
import { sidebarEdge } from "./sidebar-edge.ts";

interface SidebarState {
  readonly edge: PanelEdgeParts;
  readonly state: ReturnType<Layout["snapshot"]>;
  readonly handleFollow: () => void;
}

function useSidebarState(layout: Layout): SidebarState {
  const state = useSyncExternalStore(layout.subscribe, layout.snapshot);
  const land = useContext(LandingContext).askOnFollow;
  const handleFollow = useCallback(() => {
    if (isNarrowWindow()) {
      land();
    }
    layout.closeSidebar();
  }, [land, layout]);
  return { edge: sidebarEdge({ layout, width: state.sidebarWidth }), handleFollow, state };
}

export { useSidebarState };
