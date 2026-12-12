import { Array as Arr, Option, pipe } from "effect";
import type { Block } from "./spec.ts";
import type { ReactNode } from "react";
import { keyed } from "./keyed.ts";

interface Props {
  readonly table: Extract<Block, { readonly type: "table" }>;
}
export function Table({ table }: Props): ReactNode {
  const headings = pipe(
    keyed({ label: (column) => column, values: table.columns }),
    Arr.map(({ value: column, key: columnKey }) => (
      <th key={columnKey} className="p-2" scope="col">
        {column}
      </th>
    )),
  );
  const rows = pipe(
    keyed({ label: (row) => String(Arr.head(row).pipe(Option.getOrNull)), values: table.rows }),
    Arr.map(({ value: row, key: rowKey }) => (
      <tr key={rowKey}>
        {pipe(
          keyed({ label: String, values: row }),
          Arr.map(({ value: cell, key: cellKey }) => (
            <td key={cellKey} className="max-w-64 min-w-20 p-2">
              {cell}
            </td>
          )),
        )}
      </tr>
    )),
  );
  const head = (
    <thead className="bg-muted text-muted-foreground">
      <tr>{headings}</tr>
    </thead>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs tabular-nums" aria-label={table.title}>
        {head}
        <tbody className="divide-y">{rows}</tbody>
      </table>
    </div>
  );
}
