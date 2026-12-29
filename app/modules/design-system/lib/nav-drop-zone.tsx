import type { DragEvent, ReactNode } from "react";
import { carriedNavLink, comesFromElsewhere, markNavDragFrom } from "./nav-drag.ts";
import { useCallback } from "react";
import { useDropTarget } from "./use-drop-target.ts";

const ZONE = "flex flex-col gap-0.5";
const LIT = `${ZONE} rounded-md bg-hover ring-2 ring-link/60 ring-inset`;

interface NavDropZoneParts {
  readonly children: ReactNode;
  readonly onDropped: (carried: string) => void;
  readonly zone: string;
}

function lookOf(dropping: boolean): string {
  if (dropping) {
    return LIT;
  }
  return ZONE;
}

export function NavDropZone(parts: NavDropZoneParts): ReactNode {
  const { onDropped, zone } = parts;
  const takes = useCallback((event: DragEvent) => comesFromElsewhere({ event, zone }), [zone]);
  const handleDragStart = useCallback(
    (event: DragEvent) => {
      markNavDragFrom({ event, zone });
    },
    [zone],
  );
  const handleDropped = useCallback(
    (event: DragEvent) => {
      onDropped(carriedNavLink(event));
    },
    [onDropped],
  );
  const { dropping, handleDragEnter, handleDragLeave, handleDragOver, handleDrop } = useDropTarget({
    onDropped: handleDropped,
    takes,
  });
  return (
    <div
      className={lookOf(dropping)}
      data-dropping={dropping}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDragStart={handleDragStart}
      onDrop={handleDrop}
    >
      {parts.children}
    </div>
  );
}
