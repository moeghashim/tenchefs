import { Array as Arr, pipe } from "effect";
import type { BuildState } from "../sample.ts";
import type { ReactNode } from "react";
import { StateMark } from "./state-mark.tsx";

const ITEMS: readonly { readonly state: BuildState; readonly label: string }[] = [
  { label: "Built, verify passed", state: "built" },
  { label: "In work", state: "in-work" },
  { label: "Not built", state: "not-built" },
];

export function Legend(): ReactNode {
  return (
    <div className="flex flex-wrap gap-5 text-sm text-muted-foreground">
      {pipe(
        ITEMS,
        Arr.map((item) => (
          <span className="flex items-center gap-2" key={item.state}>
            <StateMark state={item.state} />
            {item.label}
          </span>
        )),
      )}
    </div>
  );
}
