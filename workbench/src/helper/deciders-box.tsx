import { Array as Arr, pipe } from "effect";
import type { Decider } from "../sample.ts";
import { DeciderRow } from "./decider-row.tsx";
import { Frame } from "../parts/frame.tsx";
import type { ReactNode } from "react";
import { requestPath } from "../sample.ts";

const TEXT = { label: "Who decides in this bot" } as const;

const DECIDERS: readonly Decider[] = ["Jev", "Model", "Code", "Person"];

function countOf(decider: Decider): number {
  return pipe(
    requestPath,
    Arr.filter((step) => step.decider === decider),
    Arr.length,
  );
}

export function DecidersBox(): ReactNode {
  return (
    <Frame label={TEXT.label}>
      {pipe(
        DECIDERS,
        Arr.map((decider) => <DeciderRow count={countOf(decider)} decider={decider} key={decider} />),
      )}
    </Frame>
  );
}
