import { MenuIconFrame } from "./menu-icon-frame.tsx";
import type { ReactNode } from "react";

export function LogOutIcon(): ReactNode {
  return (
    <MenuIconFrame>
      <path d="M6.5 2.5h-3v11h3M10.5 5l3 3-3 3M13.5 8H6.5" />
    </MenuIconFrame>
  );
}
