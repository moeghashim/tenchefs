import { ClosedPill } from "./closed-pill.tsx";
import { HeaderName } from "./header-name.tsx";
import { MessageHeaderDetails } from "./message-header-details.tsx";
import type { MessageHeaderParts } from "./parts.ts";
import { MessageTime } from "./message-time.tsx";
import type { ReactNode } from "react";

function hasDetails(parts: MessageHeaderParts): boolean {
  return parts.displayName !== null || parts.note !== null || parts.agent;
}

export function MessageHeader(parts: MessageHeaderParts): ReactNode {
  const { time } = parts;
  return (
    <header className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 @min-[30rem]:flex">
      <div className="flex min-w-0 items-baseline gap-2">
        <HeaderName displayName={parts.displayName} name={parts.name} nameHref={parts.nameHref} />
        {parts.closed && <ClosedPill />}
      </div>
      {hasDetails(parts) && (
        <MessageHeaderDetails agent={parts.agent} displayName={parts.displayName} name={parts.name} note={parts.note} />
      )}
      <span className="col-start-2 row-start-1 shrink-0 whitespace-nowrap">
        <MessageTime full={time.full} hidden={false} iso={time.iso} receipt={time.receipt} shown={time.ago} />
      </span>
    </header>
  );
}
