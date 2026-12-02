import type { InboxRow } from "../../board/index.ts";

const NONE = 0;
const NO_ROWS: readonly InboxRow[] = [];

interface ReadInPlace {
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: () => readonly InboxRow[];
  readonly keep: (row: InboxRow) => void;
}

function createReadInPlace(): ReadInPlace {
  const listeners = new Set<() => void>();
  let rows = NO_ROWS;
  return {
    keep: (row) => {
      if (rows.includes(row)) {
        return;
      }
      rows = [...rows.filter((each) => each.key !== row.key), row];
      for (const listener of listeners) {
        listener();
      }
    },
    snapshot: () => rows,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === NONE) {
          rows = NO_ROWS;
        }
      };
    },
  };
}

export { type ReadInPlace, createReadInPlace };
