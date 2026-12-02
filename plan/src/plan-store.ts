import { Effect, Layer, ManagedRuntime, Schedule } from "effect";
import { firstView, readPlan } from "./plan-view.ts";
import type { CookoutClient } from "../../app/modules/sdk/index.ts";
import type { PlanView } from "./plan-view.ts";

interface PlanStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly view: () => PlanView;
}

const REFRESH = "2 minutes";

function createPlanStore(client: CookoutClient): PlanStore {
  const runtime = ManagedRuntime.make(Layer.empty);
  const listeners = new Set<() => void>();
  let current = firstView;
  const reading = Effect.tap(readPlan(client), (next) =>
    Effect.sync(() => {
      current = next;
      for (const listener of listeners) {
        listener();
      }
    }),
  );
  runtime.runFork(Effect.repeat(reading, Schedule.spaced(REFRESH)));
  globalThis.addEventListener("focus", () => {
    runtime.runFork(reading);
  });
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    view: () => current,
  };
}

export type { PlanStore };
export { createPlanStore };
