import type { ReactNode } from "react";
import { timeOf } from "../../../app/modules/format/index.ts";

interface MessageMetaProps {
  readonly name: string;
  readonly at: string;
  readonly kind: string;
}

export function MessageMeta(props: MessageMetaProps): ReactNode {
  const time = timeOf(props.at);
  return (
    <p className="flex items-baseline gap-2">
      <span className="font-semibold">{props.name}</span>
      <time className="text-sm text-muted-foreground" dateTime={time.iso} title={time.full}>
        {time.short}
      </time>
      <span className="font-mono text-xs text-muted-foreground">{props.kind}</span>
    </p>
  );
}
