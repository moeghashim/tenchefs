import type { ReactNode } from "react";
import type { RoleRowParts } from "./members-parts.ts";
import { Tag } from "./tag.tsx";

interface RoleRowTextParts {
  readonly row: RoleRowParts;
}

export function RoleRowText(parts: RoleRowTextParts): ReactNode {
  const { row } = parts;
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="flex items-center gap-2 text-sm font-semibold">
        {row.name}
        {row.automatic !== null && <Tag label={row.automatic} />}
      </span>
      <span className="text-xs text-muted-foreground">{row.detail}</span>
    </span>
  );
}
