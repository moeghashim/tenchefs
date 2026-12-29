import { useCallback, useRef, useState } from "react";
import type { DragEvent } from "react";

const NONE = 0;
const ONE = 1;

type OnDrag = (event: DragEvent) => void;

interface DropTargetOf {
  readonly takes: (event: DragEvent) => boolean;
  readonly onDropped: OnDrag;
}

interface DropTarget {
  readonly dropping: boolean;
  readonly handleDragEnter: OnDrag;
  readonly handleDragLeave: OnDrag;
  readonly handleDragOver: OnDrag;
  readonly handleDrop: OnDrag;
}

export function useDropTarget({ onDropped, takes }: DropTargetOf): DropTarget {
  const inside = useRef(NONE);
  const [dropping, setDropping] = useState(false);
  const handleDragEnter = useCallback<OnDrag>(
    (event) => {
      if (takes(event)) {
        inside.current += ONE;
        setDropping(true);
      }
    },
    [takes],
  );
  const handleDragLeave = useCallback<OnDrag>(
    (event) => {
      if (takes(event)) {
        inside.current = Math.max(NONE, inside.current - ONE);
        setDropping(inside.current > NONE);
      }
    },
    [takes],
  );
  const handleDragOver = useCallback<OnDrag>(
    (event) => {
      if (takes(event)) {
        event.preventDefault();
      }
    },
    [takes],
  );
  const handleDrop = useCallback<OnDrag>(
    (event) => {
      if (takes(event)) {
        event.preventDefault();
        inside.current = NONE;
        setDropping(false);
        onDropped(event);
      }
    },
    [onDropped, takes],
  );
  return { dropping, handleDragEnter, handleDragLeave, handleDragOver, handleDrop };
}
