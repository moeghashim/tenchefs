import { Array as Arr, pipe } from "effect";
import type { ReactNode } from "react";
import { TotalTile } from "./total-tile.tsx";
import { totals } from "../sample-system.ts";

export function TotalRow(): ReactNode {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-4">
      {pipe(
        totals,
        Arr.map((total) => <TotalTile key={total.label} total={total} />),
      )}
    </div>
  );
}
