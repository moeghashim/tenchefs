import type { MessageHeaderParts } from "./parts.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

type MessageHeaderDetailsParts = Pick<MessageHeaderParts, "agent" | "displayName" | "name" | "note">;

export function MessageHeaderDetails(parts: MessageHeaderDetailsParts): ReactNode {
  return (
    <div className="col-span-2 row-start-2 flex min-w-0 items-baseline gap-2">
      {parts.displayName !== null && (
        <span className="min-w-0 truncate text-xs text-muted-foreground">{`@${parts.name}`}</span>
      )}
      {parts.note !== null && (
        <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">{parts.note}</span>
      )}
      {parts.agent && (
        <span className="shrink-0 self-center rounded border px-1 py-px text-[10px] leading-none font-medium tracking-wide text-muted-foreground uppercase">
          {textOf("messageHeaderDetails.agent")}
        </span>
      )}
    </div>
  );
}
