import type { ReactNode } from "react";
import type { RoleChipsParts } from "./members-parts.ts";

const NONE = 0;
const AT = "@";

export function RoleChips(parts: RoleChipsParts): ReactNode {
  if (parts.names.length === NONE) {
    return null;
  }
  return (
    <ul aria-label={parts.label} className="inline-flex flex-wrap gap-1">
      {parts.names.map((name) => (
        <li
          className="inline-flex items-center gap-0.5 rounded-full border px-1.5 py-px text-[10px] leading-none font-medium text-muted-foreground"
          key={name}
        >
          <span aria-hidden="true">{AT}</span>
          {name}
        </li>
      ))}
    </ul>
  );
}
