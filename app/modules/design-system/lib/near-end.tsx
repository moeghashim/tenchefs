import { useEffect, useId } from "react";
import type { ReactNode } from "react";
import { watchNearEnd } from "./near-end-watch.ts";

interface NearEndParts {
  readonly onNear: () => void;
}

export function NearEnd(parts: NearEndParts): ReactNode {
  const { onNear } = parts;
  const end = useId();
  useEffect(() => watchNearEnd({ end, onNear }), [end, onNear]);
  return <div aria-hidden="true" className="h-px" id={end} />;
}
