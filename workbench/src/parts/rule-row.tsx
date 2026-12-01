import type { ReactNode } from "react";
import type { Rule } from "../sample.ts";

interface RuleRowProps {
  readonly rule: Rule;
  readonly withPath?: boolean;
}

interface Badge {
  readonly label: string;
  readonly look: string;
}

const HOLDS: Badge = { label: "Holds", look: "rounded-full bg-online/15 px-3 py-0.5 text-sm text-online" };

const BREAKS: Badge = {
  label: "Breaks",
  look: "rounded-full bg-destructive/15 px-3 py-0.5 text-sm text-destructive",
};

function badgeOf(holds: boolean): Badge {
  if (holds) {
    return HOLDS;
  }
  return BREAKS;
}

export function RuleRow(props: RuleRowProps): ReactNode {
  const badge = badgeOf(props.rule.holds);
  const path = props.withPath === true && typeof props.rule.path === "string" && props.rule.path;
  return (
    <div className="flex flex-col gap-1">
      <p className="flex items-start gap-3">
        <span className={badge.look}>{badge.label}</span>
        {props.rule.text}
      </p>
      {typeof path === "string" && <p className="font-mono text-sm text-muted-foreground">{path}</p>}
    </div>
  );
}
