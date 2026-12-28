import { MenuIconFrame } from "./menu-icon-frame.tsx";
import type { ReactNode } from "react";

export function SectionIcon(): ReactNode {
  return (
    <MenuIconFrame>
      <path d="M2.5 4h11M5.5 8h8M5.5 12h8" />
    </MenuIconFrame>
  );
}
