import { Array as Arr, pipe } from "effect";
import { CompanyRow } from "./company-row.tsx";
import type { ReactNode } from "react";
import { TableHead } from "../parts/table-head.tsx";
import { companies } from "../sample-system.ts";

interface CompanyTableProps {
  readonly chosen: string;
  readonly onChoose: (name: string) => void;
}

const LABELS: readonly string[] = [
  "Company",
  "Template",
  "Requests",
  "Work orders",
  "Waits for owner",
  "Failed runs",
  "Last active",
];

export function CompanyTable(props: CompanyTableProps): ReactNode {
  return (
    <table className="w-full">
      <TableHead labels={LABELS} />
      <tbody>
        {pipe(
          companies,
          Arr.map((company) => (
            <CompanyRow
              chosen={company.name === props.chosen}
              company={company}
              key={company.name}
              onChoose={props.onChoose}
            />
          )),
        )}
      </tbody>
    </table>
  );
}
