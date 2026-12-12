import { Array as Arr, pipe } from "effect";
import type { ChartData, plot } from "./plot.ts";
import type { ReactNode } from "react";
import { keyed } from "./keyed.ts";

interface Props {
  readonly drawing: ReturnType<typeof plot>;
  readonly kind: ChartData["kind"];
}
export function Marks({ drawing, kind }: Props): ReactNode {
  return pipe(
    keyed({ label: (line) => line.name, values: drawing.lines }),
    Arr.map(({ value: line, key: lineKey }) => (
      <g className={line.color} key={lineKey} fill="currentColor">
        {kind === "line" && <polyline points={line.path} stroke="currentColor" strokeWidth="2" fill="none" />}
        {kind === "line" &&
          pipe(
            keyed({ label: (point) => point.label, values: line.coords }),
            Arr.map(({ value: point, key: pointKey }) => (
              <circle key={pointKey} cx={point.horizontal} cy={point.vertical} r="3">
                <title>{point.label}</title>
              </circle>
            )),
          )}
        {kind === "bar" &&
          pipe(
            keyed({ label: (point) => point.label, values: line.coords }),
            Arr.map(({ value: point, key: pointKey }) => (
              <rect
                key={pointKey}
                x={point.bar}
                y={Math.min(point.vertical, drawing.baseline)}
                width={drawing.width}
                height={Math.abs(point.vertical - drawing.baseline)}
              >
                <title>{point.label}</title>
              </rect>
            )),
          )}
      </g>
    )),
  );
}
