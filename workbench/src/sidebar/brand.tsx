import { PRODUCT_NAME } from "../../../app/modules/brand/index.ts";
import type { ReactNode } from "react";

const TEXT = { sample: "Sample data", workbench: "workbench" } as const;

export function Brand(): ReactNode {
  return (
    <div className="flex items-start justify-between gap-3 px-3">
      <p className="flex flex-col text-lg leading-tight font-semibold">
        {PRODUCT_NAME}
        <span className="text-muted-foreground">{TEXT.workbench}</span>
      </p>
      <span className="font-mono text-xs text-muted-foreground">{TEXT.sample}</span>
    </div>
  );
}
