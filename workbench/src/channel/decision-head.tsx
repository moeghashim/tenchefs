import type { ReactNode } from "react";

interface DecisionHeadProps {
  readonly who: string;
  readonly status: string;
}

export function DecisionHead(props: DecisionHeadProps): ReactNode {
  return (
    <h2 className="flex items-baseline gap-3 font-semibold">
      {props.who}
      <span className="text-sm font-normal text-mention-bar">{props.status}</span>
    </h2>
  );
}
