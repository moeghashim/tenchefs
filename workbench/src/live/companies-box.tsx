import { CompanyTable } from "./company-table.tsx";
import type { ReactNode } from "react";

interface CompaniesBoxProps {
  readonly chosen: string;
  readonly onChoose: (name: string) => void;
}

const TEXT = { hint: "Select a company to see its details.", title: "Companies" } as const;

export function CompaniesBox(props: CompaniesBoxProps): ReactNode {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-semibold">{TEXT.title}</h2>
        <p className="text-sm text-muted-foreground">{TEXT.hint}</p>
      </div>
      <CompanyTable chosen={props.chosen} onChoose={props.onChoose} />
    </section>
  );
}
