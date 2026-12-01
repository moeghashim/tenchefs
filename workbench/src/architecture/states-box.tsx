import { Array as Arr, pipe } from "effect";
import type { ReactNode } from "react";
import { StateChip } from "./state-chip.tsx";
import { machineStates } from "../sample-system.ts";

interface StatesBoxProps {
  readonly chosen: string;
  readonly onChoose: (name: string) => void;
}

const TEXT = {
  source: "From the TLA+ model, checked with TLC. Select a state to see its transitions.",
  title: "Petra · request path · states",
} as const;

export function StatesBox(props: StatesBoxProps): ReactNode {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="font-semibold">{TEXT.title}</h2>
        <p className="text-sm text-muted-foreground">{TEXT.source}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {pipe(
          machineStates,
          Arr.map((state) => (
            <StateChip chosen={state.name === props.chosen} key={state.name} onChoose={props.onChoose} state={state} />
          )),
        )}
      </div>
    </section>
  );
}
