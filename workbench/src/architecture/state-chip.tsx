import type { MachineState, MachineStateKind } from "../sample-system.ts";
import type { ReactNode } from "react";
import { useCallback } from "react";

interface StateChipProps {
  readonly state: MachineState;
  readonly chosen: boolean;
  readonly onChoose: (name: string) => void;
}

interface KindLook {
  readonly dot: string;
  readonly label: string;
  readonly ring: string;
}

const LOOKS: Readonly<Record<MachineStateKind, KindLook>> = {
  breaks: { dot: "size-2 rounded-[2px] bg-mention-bar", label: "breaks a rule", ring: "border-destructive" },
  end: { dot: "size-2 rounded-[2px] bg-muted-foreground", label: "end", ring: "border-border" },
  rest: { dot: "size-2 rounded-full border border-muted-foreground", label: "rest", ring: "border-border" },
  runs: { dot: "size-2 rounded-full bg-sky-500", label: "runs", ring: "border-border" },
  waits: { dot: "size-2 rounded-[2px] bg-mention-bar", label: "waits", ring: "border-border" },
};

function chipLook(look: KindLook, chosen: boolean): string {
  if (chosen) {
    return "flex items-center gap-2 rounded-full border border-foreground bg-accent px-4 py-2";
  }
  return `flex items-center gap-2 rounded-full border bg-card px-4 py-2 hover:bg-accent ${look.ring}`;
}

export function StateChip(props: StateChipProps): ReactNode {
  const { onChoose, state } = props;
  const look = LOOKS[state.kind];
  const handleClick = useCallback(() => {
    onChoose(state.name);
  }, [onChoose, state.name]);
  return (
    <button aria-pressed={props.chosen} className={chipLook(look, props.chosen)} onClick={handleClick} type="button">
      <span aria-hidden="true" className={look.dot} />
      {state.name}
      <span className="font-mono text-xs text-muted-foreground">{look.label}</span>
    </button>
  );
}
