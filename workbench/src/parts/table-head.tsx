import { Array as Arr, pipe } from "effect";
import type { ReactNode } from "react";

interface TableHeadProps {
  readonly labels: readonly string[];
}

export function TableHead(props: TableHeadProps): ReactNode {
  return (
    <thead className="text-left text-sm text-muted-foreground">
      <tr>
        {pipe(
          props.labels,
          Arr.map((label) => (
            <th className="pb-3 font-normal" key={label} scope="col">
              {label}
            </th>
          )),
        )}
      </tr>
    </thead>
  );
}
