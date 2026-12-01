import type { Company } from "../sample-system.ts";
import type { ReactNode } from "react";
import { useCallback } from "react";

interface CompanyRowProps {
  readonly company: Company;
  readonly chosen: boolean;
  readonly onChoose: (name: string) => void;
}

const NONE = 0;

function rowLook(chosen: boolean): string {
  if (chosen) {
    return "border-t border-border bg-accent";
  }
  return "border-t border-border hover:bg-accent";
}

function countLook(count: number, tone: string): string {
  if (count === NONE) {
    return "py-4";
  }
  return `py-4 ${tone}`;
}

export function CompanyRow(props: CompanyRowProps): ReactNode {
  const { company, onChoose } = props;
  const handleClick = useCallback(() => {
    onChoose(company.name);
  }, [company.name, onChoose]);
  return (
    <tr className={rowLook(props.chosen)}>
      <td className="py-4">
        <button aria-pressed={props.chosen} className="font-medium" onClick={handleClick} type="button">
          {company.name}
        </button>
      </td>
      <td className="py-4 text-muted-foreground">{company.template}</td>
      <td className="py-4">{company.requests}</td>
      <td className="py-4">{company.orders}</td>
      <td className={countLook(company.waits, "text-mention-bar")}>{company.waits}</td>
      <td className={countLook(company.failed, "text-destructive")}>{company.failed}</td>
      <td className="py-4 text-muted-foreground">{company.lastActive}</td>
    </tr>
  );
}
