import { Array as Arr, String as Str, pipe } from "effect";
import type { Block } from "./spec.ts";

type ChartData = Extract<Block, { readonly type: "chart" }>;
const colors = [
  "text-link",
  "text-no-reply",
  "text-online",
  "text-destructive",
  "text-code-parameter",
  "text-foreground",
];
const left = 82;
const right = 482;
const bottom = 198;
const top = 16;
const zero = 0;
const half = 0.5;
const gap = 0.8;
const one = 1;
const digits = 3;
const labelLength = 10;
const ticks = [zero, half, one];
function shorten(label: string): string {
  if (label.length <= labelLength) {
    return label;
  }
  return `${Str.slice(zero, labelLength)(label)}…`;
}
interface Tick {
  readonly position: number;
  readonly label: string;
}
interface Coordinate {
  readonly horizontal: number;
  readonly vertical: number;
  readonly bar: number;
  readonly label: string;
}
interface Line {
  readonly name: string;
  readonly color: string;
  readonly path: string;
  readonly coords: readonly Coordinate[];
}
interface Drawing {
  readonly axes: readonly Tick[];
  readonly categories: readonly Tick[];
  readonly lines: readonly Line[];
  readonly baseline: number;
  readonly empty: boolean;
  readonly width: number;
}
interface Vertical {
  readonly axes: readonly Tick[];
  readonly position: (value: number) => number;
}
function verticalScale(values: readonly number[]): Vertical {
  const scale = Math.max(...pipe(values, Arr.map(Math.abs))) || one;
  const low = Math.min(zero, ...values) / scale;
  const high = Math.max(zero, ...values) / scale;
  const range = high - low || one;
  function position(value: number): number {
    return bottom - ((value / scale - low) / range) * (bottom - top);
  }
  const axes = pipe(
    ticks,
    Arr.map((fraction) => {
      const value = (low + fraction * range) * scale;
      return { label: String(Number(value.toPrecision(digits))), position: position(value) };
    }),
  );
  return { axes, position };
}
interface Grid {
  readonly labels: readonly string[];
  readonly height: Vertical;
  readonly step: number;
  readonly width: number;
}
function center(step: number, index: number): number {
  return left + (index + half) * step;
}
function categoriesOf({ labels, step }: Grid): readonly Tick[] {
  return pipe(
    ticks,
    Arr.map((fraction) => Math.round((labels.length - one) * fraction)),
    Arr.dedupe,
    Arr.map((index) => ({ label: shorten(labels[index] ?? ""), position: center(step, index) })),
  );
}
function linesOf(chart: ChartData, { labels, height, step, width }: Grid): readonly Line[] {
  return pipe(
    chart.series,
    Arr.map(({ name, points }, index) => {
      const coords: readonly Coordinate[] = pipe(
        points,
        Arr.map((point) => {
          const horizontal = center(step, labels.indexOf(point.x));
          return {
            bar: horizontal - step * gap * half + index * width,
            horizontal,
            label: `${name} · ${point.x}: ${String(point.y)}`,
            vertical: height.position(point.y),
          };
        }),
      );
      const path = pipe(
        coords,
        Arr.map((point) => `${String(point.horizontal)},${String(point.vertical)}`),
        Arr.join(" "),
      );
      return { color: colors[index] ?? "text-foreground", coords, name, path };
    }),
  );
}
function plot(chart: ChartData): Drawing {
  const points = pipe(
    chart.series,
    Arr.flatMap((series) => series.points),
  );
  const labels = pipe(
    points,
    Arr.map((point) => point.x),
    Arr.dedupe,
  );
  const height = verticalScale(
    pipe(
      points,
      Arr.map((point) => point.y),
    ),
  );
  const step = (right - left) / Math.max(one, labels.length);
  const width = (step * gap) / Math.max(one, chart.series.length);
  const grid = { height, labels, step, width };
  return {
    axes: height.axes,
    baseline: height.position(zero),
    categories: categoriesOf(grid),
    empty: Arr.isArrayEmpty(points),
    lines: linesOf(chart, grid),
    width,
  };
}
export { plot, left, right, bottom, top, type ChartData };
