import type { ReactNode } from "react";
import type { RoleTitleParts } from "./members-parts.ts";
import { RoleTitleText } from "./role-title-text.tsx";

const AT = "@";
const ARROW = "←";

export function RoleTitle(parts: RoleTitleParts): ReactNode {
  return (
    <header className="flex flex-col gap-2 border-b px-5 py-4">
      <a className="self-start text-xs text-muted-foreground hover:text-foreground" href={parts.backHref}>
        <span aria-hidden="true">{`${ARROW} `}</span>
        {parts.backLabel}
      </a>
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-muted text-base text-muted-foreground"
        >
          {AT}
        </span>
        <RoleTitleText detail={parts.detail} name={parts.name} />
        {parts.children}
      </div>
    </header>
  );
}
