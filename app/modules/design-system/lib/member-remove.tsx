import type { MemberRemoval } from "./members-parts.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface MemberRemoveParts {
  readonly removal: MemberRemoval;
}

export function MemberRemove(parts: MemberRemoveParts): ReactNode {
  const handleClick = parts.removal.onRemove;
  return (
    <button
      aria-label={parts.removal.label}
      className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
      onClick={handleClick}
      type="button"
    >
      {textOf("memberRemove.remove")}
    </button>
  );
}
