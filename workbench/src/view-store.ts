import type { BoardView } from "./board-reads.ts";

interface ViewStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly view: () => BoardView;
  readonly change: (next: Partial<BoardView>) => void;
  readonly fail: () => void;
}

function createViewStore(first: BoardView): ViewStore {
  const listeners = new Set<() => void>();
  let current = first;
  function change(next: Partial<BoardView>): void {
    current = { ...current, ...next };
    for (const listener of listeners) {
      listener();
    }
  }
  function fail(): void {
    if (current.state === "loading") {
      change({ state: "signed-out" });
      return;
    }
    change({ state: "failed" });
  }
  return {
    change,
    fail,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    view: () => current,
  };
}

export type { ViewStore };
export { createViewStore };
