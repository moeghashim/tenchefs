import type { DayCount } from "../sample-system.ts";
import type { ReactNode } from "react";
import { useMemo } from "react";

interface DayBarProps {
  readonly day: DayCount;
  readonly most: number;
}

const WHOLE = 100;

export function DayBar(props: DayBarProps): ReactNode {
  const { day, most } = props;
  const height = useMemo(() => ({ height: `${(day.count / most) * WHOLE}%` }), [day.count, most]);
  return (
    <figure className="flex h-full flex-col items-center justify-end gap-2">
      <figcaption className="font-mono text-sm text-muted-foreground">{day.count}</figcaption>
      <span className="w-full max-w-16 rounded-t-md bg-foreground" style={height} />
      <span className="text-sm text-muted-foreground">{day.day}</span>
    </figure>
  );
}
