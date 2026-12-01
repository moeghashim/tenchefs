import { Array as Arr, pipe } from "effect";
import { Frame } from "../parts/frame.tsx";
import type { ReactNode } from "react";
import { TransitionTable } from "./transition-table.tsx";
import { transitions } from "../sample-system.ts";

interface TransitionsBoxProps {
  readonly chosen: string;
}

const TEXT = {
  all: "All transitions",
  of: (state: string): string => `Transitions in and out of ${state}`,
} as const;

function titleOf(chosen: string): string {
  if (chosen === "") {
    return TEXT.all;
  }
  return TEXT.of(chosen);
}

export function TransitionsBox(props: TransitionsBoxProps): ReactNode {
  const { chosen } = props;
  const shown = pipe(
    transitions,
    Arr.filter((transition) => chosen === "" || transition.from === chosen || transition.to === chosen),
  );
  return (
    <Frame label={titleOf(chosen)}>
      <TransitionTable shown={shown} />
    </Frame>
  );
}
