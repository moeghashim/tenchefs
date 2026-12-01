import type { Helper } from "../sample.ts";
import type { ReactNode } from "react";
import { StateMark } from "../parts/state-mark.tsx";
import { helperHref } from "../route.ts";

interface HelperRowProps {
  readonly helper: Helper;
  readonly current: boolean;
}

function lookOf(current: boolean): string {
  if (current) {
    return "flex items-center gap-3 rounded-md bg-accent px-3 py-2";
  }
  return "flex items-center gap-3 rounded-md px-3 py-2 text-muted-foreground hover:bg-accent";
}

export function HelperRow(props: HelperRowProps): ReactNode {
  const { helper } = props;
  return (
    <a aria-current={props.current && "page"} className={lookOf(props.current)} href={helperHref(helper.channel)}>
      <StateMark state={helper.state} />
      <span className="flex-1">{helper.name}</span>
      <span className="font-mono text-xs text-muted-foreground">{`${helper.built} of ${helper.total}`}</span>
    </a>
  );
}
