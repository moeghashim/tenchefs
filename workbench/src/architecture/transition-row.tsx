import type { ReactNode } from "react";
import type { Transition } from "../sample-system.ts";

interface TransitionRowProps {
  readonly transition: Transition;
}

export function TransitionRow(props: TransitionRowProps): ReactNode {
  const { transition } = props;
  return (
    <tr className="border-t border-border">
      <td className="py-3">{transition.from}</td>
      <td className="py-3 font-mono text-sm text-muted-foreground">{transition.event}</td>
      <td className="py-3 font-medium">{transition.to}</td>
    </tr>
  );
}
