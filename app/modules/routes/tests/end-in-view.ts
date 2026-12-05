import { vi } from "vitest";

interface EndInView {
  readonly scrollToEnd: () => void;
  readonly restore: () => void;
}

type Seen = (entries: readonly Readonly<Pick<IntersectionObserverEntry, "isIntersecting">>[]) => void;

const IN_VIEW = [{ isIntersecting: true }] as const;

function endInView(): EndInView {
  const watching = new Set<Seen>();
  let inView = false;
  class Observer {
    readonly #seen: Seen;
    public constructor(seen: Seen) {
      this.#seen = seen;
    }
    public observe(): void {
      watching.add(this.#seen);
      if (inView) {
        queueMicrotask(() => {
          if (watching.has(this.#seen)) {
            this.#seen(IN_VIEW);
          }
        });
      }
    }
    public disconnect(): void {
      watching.delete(this.#seen);
    }
  }
  vi.stubGlobal("IntersectionObserver", Observer);
  return {
    restore: () => {
      vi.unstubAllGlobals();
    },
    scrollToEnd: () => {
      inView = true;
      for (const seen of watching) {
        seen(IN_VIEW);
      }
    },
  };
}

export { endInView };
