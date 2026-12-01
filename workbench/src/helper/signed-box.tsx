import { Array as Arr, pipe } from "effect";
import { FactRow } from "../parts/fact-row.tsx";
import { Frame } from "../parts/frame.tsx";
import type { ReactNode } from "react";
import { petraSigned } from "../sample.ts";

const TEXT = {
  label: "Who signed the last change",
  note: "Two people sign each change. The team picks the reviewer by hand, and the reviewer is not fixed.",
  step: "Step 3, Which goal does it serve?",
} as const;

export function SignedBox(): ReactNode {
  return (
    <Frame label={TEXT.label}>
      <h3 className="font-semibold">{TEXT.step}</h3>
      {pipe(
        petraSigned,
        Arr.map((fact) => <FactRow fact={fact} key={fact.label} />),
      )}
      <p className="text-muted-foreground">{TEXT.note}</p>
    </Frame>
  );
}
