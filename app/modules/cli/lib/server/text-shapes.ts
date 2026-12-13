import { Array as Arr, Option, String as Str, pipe } from "effect";
import type { IsoTime } from "../../../time/index.ts";

interface Column<Row> {
  readonly header: string;
  readonly cell: (row: Row) => string;
}

interface Table<Row> {
  readonly columns: readonly Column<Row>[];
  readonly empty: string;
  readonly rows: readonly Row[];
}

type Field = readonly [label: string, value: Option.Option<string>];

const GAP = "  ";
const SHOWN_CHARACTERS = 120;
const MINUTE_LENGTH = "YYYY-MM-DDTHH:MM".length;

function widthOf<Row>(rows: readonly Row[], { cell, header }: Column<Row>): number {
  return Math.max(header.length, ...Arr.map(rows, (row) => cell(row).length));
}

function joined(cells: readonly string[], widths: readonly number[]): string {
  return Str.trimEnd(
    Arr.join(
      Arr.zipWith(cells, widths, (cell, width) => Str.padEnd(width)(cell)),
      GAP,
    ),
  );
}

function table<Row>({ columns, empty, rows }: Table<Row>): string {
  if (!Arr.isReadonlyArrayNonEmpty(rows)) {
    return empty;
  }
  const widths = Arr.map(columns, (column) => widthOf(rows, column));
  const header = joined(
    Arr.map(columns, ({ header: name }) => name),
    widths,
  );
  const lines = Arr.map(rows, (row) =>
    joined(
      Arr.map(columns, ({ cell }) => cell(row)),
      widths,
    ),
  );
  return Arr.join([header, ...lines], "\n");
}

function fields(each: readonly Field[]): string {
  const present = Arr.getSomes(
    Arr.map(each, ([label, value]) => Option.map(value, (text) => [`${label}:`, text] as const)),
  );
  const width = Math.max(...Arr.map(present, ([label]) => label.length));
  return Arr.join(
    Arr.map(present, ([label, text]) => `${Str.padEnd(width)(label)} ${text}`),
    "\n",
  );
}

function shown(text: string): Option.Option<string> {
  return Option.some(text);
}

function timeText(time: IsoTime): string {
  return `${pipe(time, Str.takeLeft(MINUTE_LENGTH), Str.replace("T", " "))} UTC`;
}

function oneLine(text: string): string {
  return pipe(text, Str.replaceAll(/\s+/gu, " "), Str.trim, Str.takeLeft(SHOWN_CHARACTERS));
}

export { type Column, fields, oneLine, shown, table, timeText };
