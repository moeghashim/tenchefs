import { Array as Arr, pipe } from "effect";
import type { LayerProgress } from "../prd.ts";
import { ProgressPart } from "./progress-part.tsx";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";
import { counted } from "./counts.ts";

interface ProgressLayerProps {
  readonly layer: LayerProgress;
}

const BAR =
  "h-2 w-full overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-online [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-online";

export function ProgressLayer(props: ProgressLayerProps): ReactNode {
  const { layer } = props;
  const count = counted(
    pipe(
      layer.parts,
      Arr.flatMap((part) => part.requirements),
    ),
  );
  return (
    <section aria-label={TEXT.layer(layer.number)} className="flex flex-col gap-2">
      <header className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{`${TEXT.layer(layer.number)} · ${layer.name}`}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{TEXT.builtOf(count)}</span>
      </header>
      <progress aria-label={TEXT.builtOf(count)} className={BAR} max={count.total} value={count.built} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {pipe(
          layer.parts,
          Arr.map((part) => <ProgressPart key={part.name} part={part} />),
        )}
      </div>
    </section>
  );
}
