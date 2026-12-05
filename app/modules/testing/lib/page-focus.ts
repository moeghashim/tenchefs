import type { Clock } from "../../format/index.ts";
import type { createPageFocus } from "../../page-focus/index.ts";
import { handClock } from "./hand-clock.ts";

type PageFocusAdapter = Parameters<typeof createPageFocus>[number];

interface HandFocus {
  readonly adapter: PageFocusAdapter;
  readonly blur: () => void;
  readonly focus: () => void;
  readonly hide: () => void;
  readonly show: () => void;
  readonly input: () => void;
}

function heard(): Pick<PageFocusAdapter, "listenForInput"> & Pick<HandFocus, "input"> {
  const inputs = new Set<() => void>();
  return {
    input: () => {
      for (const onInput of inputs) {
        onInput();
      }
    },
    listenForInput: (onInput) => {
      inputs.add(onInput);
      return () => {
        inputs.delete(onInput);
      };
    },
  };
}

function handFocus(clock: Clock = handClock().clock): HandFocus {
  const listeners = new Set<() => void>();
  const { input, listenForInput } = heard();
  let focused = true;
  let visible = true;

  function set(change: () => void): void {
    change();
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    adapter: {
      clock,
      focused: () => focused && visible,
      listen: (onChange) => {
        listeners.add(onChange);
        return () => {
          listeners.delete(onChange);
        };
      },
      listenForInput,
    },
    blur: () => {
      set(() => {
        focused = false;
      });
    },
    focus: () => {
      set(() => {
        focused = true;
      });
    },
    hide: () => {
      set(() => {
        visible = false;
      });
    },
    input,
    show: () => {
      set(() => {
        visible = true;
      });
    },
  };
}

export { type HandFocus, handFocus };
