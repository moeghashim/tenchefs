import type { ReactNode } from "react";
import { ThreadMetaIcon } from "./thread-meta-icon.tsx";

export function ThreadChipIcon(): ReactNode {
  return (
    <span className="text-muted-foreground [&>svg]:h-[11px] [&>svg]:w-[11px]">
      <ThreadMetaIcon />
    </span>
  );
}
