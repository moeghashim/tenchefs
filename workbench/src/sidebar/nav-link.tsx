import type { ReactNode } from "react";

interface NavLinkProps {
  readonly href: string;
  readonly label: string;
  readonly current: boolean;
  readonly count?: number;
}

function lookOf(current: boolean): string {
  if (current) {
    return "flex items-center justify-between rounded-md bg-accent px-3 py-2 font-medium";
  }
  return "flex items-center justify-between rounded-md px-3 py-2 font-medium hover:bg-accent";
}

const NONE = 0;

function shownCount(count: number | undefined): number | null {
  if (typeof count !== "number" || count === NONE) {
    return null;
  }
  return count;
}

export function NavLink(props: NavLinkProps): ReactNode {
  const count = shownCount(props.count);
  return (
    <a aria-current={props.current && "page"} className={lookOf(props.current)} href={props.href}>
      {props.label}
      {typeof count === "number" && (
        <span className="grid size-5 place-items-center rounded-full bg-mention-bar text-xs text-black">{count}</span>
      )}
    </a>
  );
}
