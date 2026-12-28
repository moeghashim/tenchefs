import type { ChoiceGroupParts } from "./parts.ts";
import { ChoiceRow } from "./choice-row.tsx";
import type { ReactNode } from "react";

export function ChoiceList(parts: ChoiceGroupParts): ReactNode {
  const handleChoose = parts.onChoose;
  return (
    <div aria-label={parts.label} className="grid max-h-72 gap-0.5 overflow-y-auto text-sm" role="radiogroup">
      {parts.choices.map((choice) => (
        <ChoiceRow
          chosen={parts.value === choice.value}
          key={choice.value}
          label={choice.label}
          name={parts.label}
          onChoose={handleChoose}
          value={choice.value}
        />
      ))}
    </div>
  );
}
