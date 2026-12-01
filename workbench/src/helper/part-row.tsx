import type { Part } from "../sample.ts";
import type { ReactNode } from "react";
import { StateMark } from "../parts/state-mark.tsx";

interface PartRowProps {
  readonly part: Part;
}

export function PartRow(props: PartRowProps): ReactNode {
  const { part } = props;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="flex items-center gap-3 font-semibold">
        <StateMark state={part.state} />
        {part.name}
      </h3>
      <p className="pl-5 text-muted-foreground">{part.text}</p>
      {typeof part.uses === "string" && (
        <p className="pl-5 font-mono text-sm text-muted-foreground">{`Uses: ${part.uses}`}</p>
      )}
    </div>
  );
}
