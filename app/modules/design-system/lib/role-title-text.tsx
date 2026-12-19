import type { ReactNode } from "react";

interface RoleTitleTextParts {
  readonly name: string;
  readonly detail: string;
}

export function RoleTitleText(parts: RoleTitleTextParts): ReactNode {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <h2 className="truncate text-xl font-bold">{parts.name}</h2>
      <p className="text-xs text-muted-foreground">{parts.detail}</p>
    </div>
  );
}
