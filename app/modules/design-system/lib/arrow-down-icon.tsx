import { MenuIconFrame } from "./menu-icon-frame.tsx";
import type { ReactNode } from "react";

export function ArrowDownIcon(): ReactNode {
  return (
    <MenuIconFrame>
      <path d="M8 3v10M4 9l4 4 4-4" />
    </MenuIconFrame>
  );
}
