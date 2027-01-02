import type { Layout } from "../../layout/index.ts";
import type { PanelEdgeParts } from "../../design-system/layout.tsx";
import { sidebarWidths } from "../../layout/index.ts";
import { textOf } from "../../text/index.ts";

interface SidebarEdgeOptions {
  readonly layout: Layout;
  readonly width: number;
}

function sidebarEdge({ layout, width }: SidebarEdgeOptions): PanelEdgeParts {
  return {
    label: textOf("sidebarEdge.label"),
    max: sidebarWidths.max,
    min: sidebarWidths.min,
    onClose: null,
    onResize: layout.resizeSidebar,
    side: "right",
    step: sidebarWidths.step,
    width,
  };
}

export { sidebarEdge };
