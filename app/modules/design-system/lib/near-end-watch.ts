const ONE_SCREEN = "100% 0px";
const SCROLLER = "[data-feed-scroll]";

type Seen = readonly Readonly<Pick<IntersectionObserverEntry, "isIntersecting">>[];

interface NearEnd {
  readonly end: string;
  readonly onNear: () => void;
}

function endOf(end: string): HTMLElement | null {
  return globalThis.document.querySelector<HTMLElement>(`[id="${end}"]`);
}

function observerOf({ end, onNear }: NearEnd): IntersectionObserver | null {
  const shown = endOf(end);
  if (shown === null || typeof globalThis.IntersectionObserver !== "function") {
    return null;
  }
  const observer = new globalThis.IntersectionObserver(
    (entries: Seen) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        onNear();
      }
    },
    { root: shown.closest(SCROLLER), rootMargin: ONE_SCREEN },
  );
  observer.observe(shown);
  return observer;
}

function watchNearEnd(nearEnd: NearEnd): () => void {
  const observer = observerOf(nearEnd);
  return () => {
    if (observer !== null) {
      observer.disconnect();
    }
  };
}

export { watchNearEnd };
