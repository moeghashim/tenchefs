import type { ReactNode } from "react";

const AT = "@";

export function RoleMark(): ReactNode {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[10px] text-muted-foreground"
    >
      {AT}
    </span>
  );
}
