import type { ReactNode } from "react";

interface TabLinkProps {
  readonly active: boolean;
  readonly href: string;
  readonly label: string;
}

const ACTIVE = "rounded-md bg-accent px-2.5 py-1 text-[13px] font-medium text-foreground";

const IDLE = "rounded-md px-2.5 py-1 text-[13px] text-muted-foreground hover:bg-hover hover:text-foreground";

function lookOf(active: boolean): string {
  if (active) {
    return ACTIVE;
  }
  return IDLE;
}

export function TabLink(props: TabLinkProps): ReactNode {
  return (
    <a aria-current={props.active && "page"} className={lookOf(props.active)} href={props.href}>
      {props.label}
    </a>
  );
}
