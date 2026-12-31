import { Effect, Function, Option } from "effect";
import type { HarnessLiveDelivery } from "./live-delivery-seam.ts";
import type { Registration } from "./registrations.ts";
import { claudeCodeLiveDelivery } from "./claude-code-live-delivery.ts";

const adapters: Readonly<Record<string, HarnessLiveDelivery>> = { "claude-code": claudeCodeLiveDelivery };

const noLiveDelivery: HarnessLiveDelivery = {
  ackWithinMinutes: 0,
  backgroundOf: Option.none,
  freshOf: Option.none,
  inboundWarning: () => Effect.succeedNone,
  reachOf: () => Effect.succeed({ kind: "none" }),
  refusedAsBusy: Function.constFalse,
};

function liveDeliveryFor({ harness }: Registration): HarnessLiveDelivery {
  return adapters[harness] ?? noLiveDelivery;
}

export { liveDeliveryFor };
