import { Array as Arr, Option, pipe } from "effect";
import { useCallback, useState } from "react";
import { Legend } from "../parts/legend.tsx";
import type { ReactNode } from "react";
import { StepDetailBox } from "./step-detail-box.tsx";
import { StepRow } from "./step-row.tsx";
import { requestPath } from "../sample.ts";

interface StepPanelProps {
  readonly helper: string;
}

const TEXT = {
  intro: "The structure of this building block. Select a step to examine it.",
  title: (helper: string): string => `${helper} · request path`,
} as const;

const FIRST_OPEN = 4;

export function StepPanel(props: StepPanelProps): ReactNode {
  const [chosen, setChosen] = useState(FIRST_OPEN);
  const handleChoose = useCallback((step: number) => {
    setChosen(step);
  }, []);
  const step = pipe(
    requestPath,
    Arr.findFirst((found) => found.number === chosen),
  );
  return (
    <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-l border-border p-6">
      <h2 className="text-lg font-semibold">{TEXT.title(props.helper)}</h2>
      <p className="text-muted-foreground">{TEXT.intro}</p>
      <Legend />
      {pipe(
        requestPath,
        Arr.map((row) => (
          <StepRow chosen={row.number === chosen} key={row.number} onChoose={handleChoose} step={row} />
        )),
      )}
      {Option.isSome(step) && <StepDetailBox step={step.value} />}
    </aside>
  );
}
