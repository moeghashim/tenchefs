import type { PageFocusAdapter } from "./page-focus.ts";
import { browserClock } from "../../format/index.ts";

const EVENTS = ["focus", "blur"] as const;
const INPUTS = ["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchstart"] as const;
const INPUT_THROTTLE_MILLIS = 1000;
const LISTENING = { capture: true, passive: true } as const;

function listenForInput(onInput: () => void): () => void {
  let toldAt = Number.NEGATIVE_INFINITY;
  function heard(event: Readonly<Event>): void {
    if (event.timeStamp - toldAt < INPUT_THROTTLE_MILLIS) {
      return;
    }
    toldAt = event.timeStamp;
    onInput();
  }
  for (const input of INPUTS) {
    globalThis.addEventListener(input, heard, LISTENING);
  }
  return () => {
    for (const input of INPUTS) {
      globalThis.removeEventListener(input, heard, LISTENING);
    }
  };
}

function documentFocusAdapter(): PageFocusAdapter {
  return {
    clock: browserClock,
    focused: () => globalThis.document.visibilityState === "visible" && globalThis.document.hasFocus(),
    listen: (onChange) => {
      globalThis.document.addEventListener("visibilitychange", onChange);
      for (const event of EVENTS) {
        globalThis.addEventListener(event, onChange);
      }
      return () => {
        globalThis.document.removeEventListener("visibilitychange", onChange);
        for (const event of EVENTS) {
          globalThis.removeEventListener(event, onChange);
        }
      };
    },
    listenForInput,
  };
}

export { documentFocusAdapter };
