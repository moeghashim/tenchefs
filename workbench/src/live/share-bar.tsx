import type { ReactNode } from "react";
import type { Share } from "../sample-system.ts";
import { useMemo } from "react";

interface ShareBarProps {
  readonly share: Share;
}

function fillOf(warn: boolean): string {
  if (warn) {
    return "block h-2 rounded-full bg-mention-bar";
  }
  return "block h-2 rounded-full bg-foreground";
}

export function ShareBar(props: ShareBarProps): ReactNode {
  const { share } = props;
  const width = useMemo(() => ({ width: `${share.percent}%` }), [share.percent]);
  return (
    <div className="grid grid-cols-[10rem_minmax(0,1fr)_3rem] items-center gap-4">
      <span>{share.label}</span>
      <span className="h-2 rounded-full bg-muted">
        <span className={fillOf(share.warn)} style={width} />
      </span>
      <span className="text-right font-mono text-sm text-muted-foreground">{`${share.percent}%`}</span>
    </div>
  );
}
