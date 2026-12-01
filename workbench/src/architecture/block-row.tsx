import { Array as Arr, pipe } from "effect";
import { BlockTile } from "./block-tile.tsx";
import type { ReactNode } from "react";
import { blocks } from "../sample-system.ts";

const OPEN = "Petra · request path";

export function BlockRow(): ReactNode {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-4">
      {pipe(
        blocks,
        Arr.map((block) => <BlockTile block={block} key={block.name} open={block.name === OPEN} />),
      )}
    </div>
  );
}
