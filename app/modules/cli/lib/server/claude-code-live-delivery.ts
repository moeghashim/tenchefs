import { Effect, Option } from "effect";
import type { HarnessLiveDelivery, LiveDeliveryNeeds, LiveDeliveryWarning } from "./live-delivery-seam.ts";
import { backgroundOf, freshOf } from "./claude-code-background.ts";
import type { Registration } from "./registrations.ts";
import { inboundWarning } from "./claude-code-inbound.ts";
import { reachOf } from "./claude-code-inbox.ts";

const ACK_WITHIN_MINUTES = 10;
const RUNNING_IN_BACKGROUND = /running in the background|moved to a background session/u;

function warningFor(
  registration: Registration,
): Effect.Effect<Option.Option<LiveDeliveryWarning>, never, LiveDeliveryNeeds> {
  return Effect.map(
    inboundWarning(registration),
    Option.map(({ crossSessionInbound, fix }) => ({
      crossSessionInbound,
      fix,
      warning:
        `${registration.agent}'s Claude Code session would ${crossSessionInbound} runner messages ` +
        `(crossSessionInbound), so a mention waits for a wake run while it is open. Launch it with: ${fix}`,
    })),
  );
}

const claudeCodeLiveDelivery: HarnessLiveDelivery = {
  ackWithinMinutes: ACK_WITHIN_MINUTES,
  backgroundOf,
  freshOf,
  inboundWarning: warningFor,
  reachOf,
  refusedAsBusy: (output) => RUNNING_IN_BACKGROUND.test(output),
};

export { claudeCodeLiveDelivery };
