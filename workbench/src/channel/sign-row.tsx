import type { BuildState } from "../sample.ts";
import type { ReactNode } from "react";
import { StateMark } from "../parts/state-mark.tsx";

interface SignRowProps {
  readonly label: string;
  readonly who: string;
  readonly signed: boolean;
}

const TEXT = { signed: "Signed", waits: "Waits" } as const;

interface Look {
  readonly state: BuildState;
  readonly status: string;
  readonly tone: string;
}

const SIGNED: Look = { state: "built", status: TEXT.signed, tone: "text-online" };

const WAITING: Look = { state: "in-work", status: TEXT.waits, tone: "text-mention-bar" };

function lookOf(signed: boolean): Look {
  if (signed) {
    return SIGNED;
  }
  return WAITING;
}

export function SignRow(props: SignRowProps): ReactNode {
  const look = lookOf(props.signed);
  return (
    <p className="grid grid-cols-[auto_9rem_minmax(0,1fr)_auto] items-center gap-3">
      <StateMark state={look.state} />
      <span className="text-muted-foreground">{props.label}</span>
      <span className="font-medium">{props.who}</span>
      <span className={look.tone}>{look.status}</span>
    </p>
  );
}
