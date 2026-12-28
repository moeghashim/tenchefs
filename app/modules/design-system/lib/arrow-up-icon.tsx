import { MenuIconFrame } from "./menu-icon-frame.tsx";
import type { ReactNode } from "react";

export function ArrowUpIcon(): ReactNode {
  return (
    <MenuIconFrame>
      <path d="M8 13V3M4 7l4-4 4 4" />
    </MenuIconFrame>
  );
}
