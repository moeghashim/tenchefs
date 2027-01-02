import type { FieldLabelParts } from "./prompt-parts.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

export function FieldLabel(parts: FieldLabelParts): ReactNode {
  return (
    <span className="flex items-baseline gap-2">
      <label className="font-mono text-xs text-foreground" htmlFor={parts.ids.control}>
        {parts.label}
      </label>
      {parts.required && (
        <span aria-hidden className="text-[11px] text-muted-foreground">
          {textOf("fieldLabel.required")}
        </span>
      )}
    </span>
  );
}
