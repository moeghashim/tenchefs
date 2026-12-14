import type { ReactNode } from "react";

interface LabelledBlockParts {
  readonly label: string;
  readonly control: string;
  readonly children: ReactNode;
}

export function LabelledBlock(parts: LabelledBlockParts): ReactNode {
  return (
    <div className="flex flex-col gap-1.5 border-b px-5 py-4">
      <label className="text-xs text-muted-foreground" htmlFor={parts.control}>
        {parts.label}
      </label>
      <div className="relative max-w-sm">{parts.children}</div>
    </div>
  );
}
