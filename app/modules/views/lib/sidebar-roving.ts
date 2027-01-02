import type { Act } from "../../keymap/index.ts";
import { labelled } from "../../text/index.ts";

const IN_TAB_ORDER = 0;
const OUT_OF_TAB_ORDER = -1;
const NOT_FOUND = -1;
const FIRST = 0;
const LAST = 1;
const STEPS = { next: 1, previous: -1 } as const;

type Chosen = () => Element | null;

function nav(): string {
  return `nav${labelled("regions.sidebar")}`;
}

function links(): string {
  return `:is(${nav()} a[href], ${nav()} button[data-section])`;
}

function rowButtons(): string {
  return `:is(${nav()} li button, ${nav()} [data-nav-row] button:not([data-section]))`;
}

function sidebar(): Element | null {
  return globalThis.document.querySelector(nav());
}

function linksIn(): readonly HTMLElement[] {
  return [...globalThis.document.querySelectorAll<HTMLElement>(links())];
}

function focusedAt(): number {
  const active = globalThis.document.activeElement;
  let at = NOT_FOUND;
  for (const [index, link] of linksIn().entries()) {
    if (link === active) {
      at = index;
    }
  }
  return at;
}

function stopIn(chosen: Chosen): Element | undefined {
  const shown = linksIn();
  const picked = chosen();
  for (const link of shown) {
    if (link === picked) {
      return link;
    }
  }
  return globalThis.document.querySelector(`${links()}[aria-current="page"]`) ?? shown[FIRST];
}

function tabIndexOf(stop: boolean): number {
  if (stop) {
    return IN_TAB_ORDER;
  }
  return OUT_OF_TAB_ORDER;
}

function rove(chosen: Chosen): void {
  const stop = stopIn(chosen);
  for (const link of linksIn()) {
    link.tabIndex = tabIndexOf(link === stop);
  }
  for (const button of globalThis.document.querySelectorAll<HTMLElement>(rowButtons())) {
    button.tabIndex = OUT_OF_TAB_ORDER;
  }
}

function roving(): () => void {
  let chosen: Element | null = null;
  function picked(): Element | null {
    return chosen;
  }
  function changed(): void {
    chosen = linksIn()[focusedAt()] ?? chosen;
    rove(picked);
  }
  const observer = new MutationObserver(changed);
  observer.observe(globalThis.document.body, {
    attributeFilter: ["aria-current", "href"],
    childList: true,
    subtree: true,
  });
  globalThis.document.addEventListener("focusin", changed);
  changed();
  return () => {
    observer.disconnect();
    globalThis.document.removeEventListener("focusin", changed);
  };
}

function focusAt(to: (at: number, count: number) => number): Act {
  return () => {
    const at = focusedAt();
    if (at === NOT_FOUND) {
      return false;
    }
    const shown = linksIn();
    const target = to(at, shown.length);
    for (const [index, link] of shown.entries()) {
      if (index === target) {
        link.focus();
      }
    }
    return true;
  };
}

function moveFocus(step: keyof typeof STEPS): Act {
  return focusAt((at, count) => Math.min(Math.max(at + STEPS[step], FIRST), count - LAST));
}

function focusEnd(end: "first" | "last"): Act {
  return focusAt((_at, count) => {
    if (end === "first") {
      return FIRST;
    }
    return count - LAST;
  });
}

export { focusEnd, moveFocus, roving, sidebar };
