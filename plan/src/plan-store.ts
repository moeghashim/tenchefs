import { Array as Arr, Effect, Layer, ManagedRuntime, Option, Schedule, pipe } from "effect";
import type { Detail, PlanView } from "./plan-view.ts";
import { NO_DETAIL, firstView, readPlan } from "./plan-view.ts";
import type { CookoutClient } from "../../app/modules/sdk/index.ts";
import type { Selection } from "./selection.ts";
import { createCookoutClient } from "../../app/modules/sdk/index.ts";
import { readComments } from "./github.ts";
import { readThread } from "./board.ts";

interface PlanStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly view: () => PlanView;
  readonly open: (selection: Selection) => void;
}

const REFRESH = "2 minutes";

function detailReading(client: CookoutClient, selection: Selection): Effect.Effect<Detail> {
  if (selection.kind === "issue") {
    return Effect.match(readComments(selection.number), {
      onFailure: (): Detail => ({ comments: [], kind: "issue", number: selection.number, source: "failed" }),
      onSuccess: (comments): Detail => ({ comments, kind: "issue", number: selection.number, source: "ready" }),
    });
  }
  if (selection.kind === "thread") {
    return Effect.match(readThread({ client, id: selection.id }), {
      onFailure: (): Detail => ({ id: selection.id, kind: "thread", source: "failed", thread: null }),
      onSuccess: (thread): Detail => ({ id: selection.id, kind: "thread", source: "ready", thread }),
    });
  }
  return Effect.succeed(NO_DETAIL);
}

function loadingDetail(selection: Selection): Detail {
  if (selection.kind === "issue") {
    return { comments: [], kind: "issue", number: selection.number, source: "loading" };
  }
  if (selection.kind === "thread") {
    return { id: selection.id, kind: "thread", source: "loading", thread: null };
  }
  return NO_DETAIL;
}

function keyOf(selection: Selection): string {
  if (selection.kind === "issue") {
    return `issue-${String(selection.number)}`;
  }
  if (selection.kind === "thread") {
    return `thread-${String(selection.id)}`;
  }
  return "none";
}

function sameSelection(left: Selection, right: Selection): boolean {
  return keyOf(left) === keyOf(right);
}

function createPlanStore(client: CookoutClient): PlanStore {
  const runtime = ManagedRuntime.make(Layer.empty);
  const listeners = new Set<() => void>();
  let current = firstView;
  let wanted: Selection = { kind: "none" };
  function change(next: Partial<PlanView>): void {
    current = { ...current, ...next };
    for (const listener of listeners) {
      listener();
    }
  }
  const reading = Effect.tap(readPlan(client), (next) => Effect.sync(change.bind(globalThis, next)));
  runtime.runFork(Effect.repeat(reading, Schedule.spaced(REFRESH)));
  globalThis.addEventListener("focus", () => {
    runtime.runFork(reading);
  });
  return {
    open: (selection) => {
      if (sameSelection(wanted, selection)) {
        return;
      }
      wanted = selection;
      change({ detail: loadingDetail(selection) });
      const detail = detailReading(client, selection);
      runtime.runFork(
        Effect.tap(detail, (read) =>
          Effect.sync(() => {
            if (wanted === selection) {
              change({ detail: read });
            }
          }),
        ),
      );
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    view: () => current,
  };
}

const shared: PlanStore[] = [];

function madePlanStore(): PlanStore {
  const store = createPlanStore(createCookoutClient({ env: {}, url: globalThis.location.origin }));
  shared.push(store);
  return store;
}

function sharedPlanStore(): PlanStore {
  return pipe(Arr.head(shared), Option.getOrElse(madePlanStore));
}

export type { PlanStore };
export { sharedPlanStore };
