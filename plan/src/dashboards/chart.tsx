import { Array as Arr, pipe } from "effect";
import { bottom, left, plot, right, top } from "./plot.ts";
import type { ChartData } from "./plot.ts";
import { Marks } from "./marks.tsx";
import type { ReactNode } from "react";
import { keyed } from "./keyed.ts";
import { words } from "./labels.ts";

interface Props {
  readonly chart: ChartData;
}
const single = 1;
function legendOf(drawing: ReturnType<typeof plot>): ReactNode {
  return (
    drawing.lines.length > single && (
      <ul className="flex flex-wrap gap-3 text-xs">
        {pipe(
          keyed({ label: (line) => line.name, values: drawing.lines }),
          Arr.map(({ value: line, key: lineKey }) => (
            <li key={lineKey} className="flex items-center gap-1">
              <span className={`size-2 rounded-full bg-current ${line.color}`} />
              {line.name}
            </li>
          )),
        )}
      </ul>
    )
  );
}
export function Chart({ chart }: Props): ReactNode {
  const drawing = plot(chart);
  if (drawing.empty) {
    return <p>{words.none}</p>;
  }
  const graphic = (
    <svg
      viewBox="0 0 524 230"
      role="img"
      aria-label={chart.title ?? words.chart}
      className="w-full fill-current text-sm text-muted-foreground"
    >
      {pipe(
        drawing.axes,
        Arr.map((axis) => (
          <g key={axis.position}>
            <text x="74" y={axis.position} textAnchor="end" dominantBaseline="middle">
              {axis.label}
            </text>
            <line x1={left} x2={right} y1={axis.position} y2={axis.position} className="stroke-border" />
          </g>
        )),
      )}
      <line x1={left} x2={left} y1={top} y2={bottom} stroke="currentColor" />
      <line x1={left} x2={right} y1={drawing.baseline} y2={drawing.baseline} stroke="currentColor" />
      {pipe(
        drawing.categories,
        Arr.map((tick) => (
          <text key={tick.position} x={tick.position} y="220" textAnchor="middle">
            {tick.label}
          </text>
        )),
      )}
      <Marks drawing={drawing} kind={chart.kind} />
    </svg>
  );
  return (
    <>
      {graphic}
      {legendOf(drawing)}
    </>
  );
}
