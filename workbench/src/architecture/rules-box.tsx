import { Array as Arr, pipe } from "effect";
import { Frame } from "../parts/frame.tsx";
import type { ReactNode } from "react";
import { RuleRow } from "../parts/rule-row.tsx";
import { rules } from "../sample.ts";

const TEXT = { title: "Rules that the model checks" } as const;

export function RulesBox(): ReactNode {
  return (
    <Frame label={TEXT.title}>
      {pipe(
        rules,
        Arr.map((rule) => <RuleRow key={rule.text} rule={rule} withPath />),
      )}
    </Frame>
  );
}
