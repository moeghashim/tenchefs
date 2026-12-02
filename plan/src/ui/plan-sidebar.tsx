import { Sidebar, SidebarBody, SidebarFooter } from "../../../app/modules/design-system/layout.tsx";
import type { Layout } from "../../../app/modules/layout/index.ts";
import type { LayoutState } from "./layout-state.ts";
import { PRODUCT_NAME } from "../../../app/modules/brand/index.ts";
import type { PanelEdgeParts } from "../../../app/modules/design-system/layout.tsx";
import { PlanNav } from "./plan-nav.tsx";
import type { ReactNode } from "react";
import { SettingsLink } from "./settings-link.tsx";
import { TEXT } from "./text.ts";
import { boardHref } from "./board-href.ts";
import { sidebarWidths } from "../../../app/modules/layout/index.ts";
import { useMemo } from "react";

interface PlanSidebarProps {
  readonly channels: readonly string[];
  readonly layout: Layout;
  readonly shown: LayoutState;
}

const HOME = boardHref("inbox");

export function PlanSidebar(props: PlanSidebarProps): ReactNode {
  const { layout, shown } = props;
  const handleClose = layout.closeSidebar;
  const handleToggleCollapsed = layout.toggleCollapsed;
  const edge = useMemo(
    (): PanelEdgeParts => ({
      label: TEXT.resize,
      max: sidebarWidths.max,
      min: sidebarWidths.min,
      onClose: null,
      onResize: layout.resizeSidebar,
      side: "right",
      step: sidebarWidths.step,
      width: shown.sidebarWidth,
    }),
    [layout.resizeSidebar, shown.sidebarWidth],
  );
  return (
    <Sidebar
      collapsed={shown.collapsed}
      edge={edge}
      home={HOME}
      label={TEXT.sidebar}
      onFollowHome={handleClose}
      onToggleCollapsed={handleToggleCollapsed}
      open={shown.sidebar}
      title={PRODUCT_NAME}
    >
      <SidebarBody onFollow={handleClose}>
        <PlanNav channels={props.channels} />
      </SidebarBody>
      <SidebarFooter>
        <SettingsLink />
      </SidebarFooter>
    </Sidebar>
  );
}
