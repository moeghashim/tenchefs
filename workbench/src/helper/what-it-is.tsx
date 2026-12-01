import { Array as Arr, pipe } from "effect";
import { FactRow } from "../parts/fact-row.tsx";
import { Frame } from "../parts/frame.tsx";
import type { ReactNode } from "react";
import { petraFacts } from "../sample.ts";

const TEXT = {
  label: "What it is",
  text: "The master. She receives each request and each trigger. She decides what to do, gives work to a bot, and talks to the owner. She does not do the work herself.",
} as const;

export function WhatItIs(): ReactNode {
  return (
    <Frame label={TEXT.label}>
      <p className="text-lg">{TEXT.text}</p>
      {pipe(
        petraFacts,
        Arr.map((fact) => <FactRow fact={fact} key={fact.label} />),
      )}
    </Frame>
  );
}
