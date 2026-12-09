import type { Clock } from "../../format/index.ts";

const IDLE_AFTER_MILLIS = 120_000;
const NONE = 0;

interface PageFocusAdapter {
  readonly focused: () => boolean;
  readonly listen: (onChange: () => void) => () => void;
  readonly listenForInput: (onInput: () => void) => () => void;
  readonly clock: Clock;
}
interface PageFocus {
  readonly subscribe: (listener: () => void) => () => void;
  readonly focused: () => boolean;
}

interface Idleness {
  readonly idle: () => boolean;
  readonly heard: (changed: () => void) => void;
  readonly forget: () => void;
}

function createIdleness(clock: Clock): Idleness {
  let idle = false;
  let stopCount: (() => void) | null = null;
  function forget(): void {
    if (stopCount !== null) {
      stopCount();
      stopCount = null;
    }
    idle = false;
  }
  return {
    forget,
    heard: (changed) => {
      forget();
      stopCount = clock.after(IDLE_AFTER_MILLIS, () => {
        stopCount = null;
        idle = true;
        changed();
      });
      changed();
    },
    idle: () => idle,
  };
}

function createPageFocus(adapter: PageFocusAdapter): PageFocus {
  const listeners = new Set<() => void>();
  const idleness = createIdleness(adapter.clock);
  function looking(): boolean {
    return !idleness.idle() && adapter.focused();
  }
  let last = looking();
  let stops: readonly (() => void)[] = [];

  function changed(): void {
    const now = looking();
    if (now !== last) {
      last = now;
      for (const listener of listeners) {
        listener();
      }
    }
  }
  function heard(): void {
    idleness.heard(changed);
  }

  return {
    focused: looking,
    subscribe: (listener) => {
      if (listeners.size === NONE) {
        heard();
        last = looking();
        stops = [adapter.listen(changed), adapter.listenForInput(heard), idleness.forget];
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === NONE) {
          for (const each of stops) {
            each();
          }
        }
      };
    },
  };
}

export { type PageFocus, type PageFocusAdapter, createPageFocus };
