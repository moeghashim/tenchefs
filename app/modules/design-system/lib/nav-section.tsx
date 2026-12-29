import { ActionMenu } from "./action-menu.tsx";
import type { ActionMenuParts } from "./menu-parts.ts";
import { NavSectionButton } from "./nav-section-button.tsx";
import type { NavSectionButtonParts } from "./nav-section-button.tsx";
import type { ReactNode } from "react";

interface NavSectionParts extends NavSectionButtonParts {
  readonly menu: ActionMenuParts;
}

export function NavSection(parts: NavSectionParts): ReactNode {
  const handleToggle = parts.onToggle;
  return (
    <h2 className="flex pt-4 pb-0.5" data-nav-row>
      <ActionMenu choices={parts.menu.choices} label={parts.menu.label}>
        <NavSectionButton
          collapsed={parts.collapsed}
          label={parts.label}
          marked={parts.marked}
          onToggle={handleToggle}
          section={parts.section}
        >
          {parts.children}
        </NavSectionButton>
      </ActionMenu>
    </h2>
  );
}
