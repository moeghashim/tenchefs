import { Array as Arr, pipe } from "effect";
import type { ReactNode } from "react";
import { RuleRow } from "../parts/rule-row.tsx";
import { rules } from "../sample.ts";

const TEXT = { label: "Rules that the model checks", open: "Open the state machine" } as const;

export function HelperRules(): ReactNode {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-sm text-muted-foreground">{TEXT.label}</h2>
        <a className="underline" href="#/architecture">
          {TEXT.open}
        </a>
      </div>
      {pipe(
        rules,
        Arr.map((rule) => <RuleRow key={rule.text} rule={rule} />),
      )}
    </section>
  );
}
