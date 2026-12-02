import type { ReactNode } from "react";
import type { Requirement } from "../prd.ts";
import { TEXT } from "./text.ts";

interface RequirementCellProps {
  readonly requirement: Requirement;
}

const BUILT = "size-3.5 rounded-sm bg-online";

const NOT_BUILT = "size-3.5 rounded-sm border border-dashed border-muted-foreground/60";

function lookOf(requirement: Requirement): string {
  if (requirement.built) {
    return BUILT;
  }
  return NOT_BUILT;
}

export function RequirementCell(props: RequirementCellProps): ReactNode {
  const label = TEXT.requirement(props.requirement);
  return <li aria-label={label} className={lookOf(props.requirement)} title={label} />;
}
