import type { BuildState } from "../sample.ts";
import type { ReactNode } from "react";

interface StateMarkProps {
  readonly state: BuildState;
}

const LOOKS: Readonly<Record<BuildState, string>> = {
  built: "size-2 shrink-0 rounded-full bg-online",
  "in-work": "size-2 shrink-0 rounded-[2px] bg-mention-bar",
  "not-built": "size-2 shrink-0 rounded-full border border-muted-foreground",
};

export function StateMark(props: StateMarkProps): ReactNode {
  return <span aria-hidden="true" className={LOOKS[props.state]} />;
}
