import { Effect, Option, Schedule } from "effect";
import type { BackgroundSessions } from "./live-delivery-seam.ts";
import type { EventToLog } from "./runner-log.ts";
import type { InboxItem } from "../../../sdk/index.ts";
import type { Recovery } from "./session-recovery.ts";
import type { Registration } from "./registrations.ts";
import type { RunPlace } from "./run-place.ts";
import type { Spawner } from "./wake-waiting.ts";
import { idsOf } from "./wake-waiting.ts";
import { runBeside } from "./wake-run-beside.ts";

const CLOSED_WITHIN = "10 seconds";
const CLOSED_POLL = Schedule.spaced("1 second");

interface Stuck {
  readonly background: BackgroundSessions;
  readonly fresh: Recovery["fresh"];
  readonly items: readonly InboxItem[];
  readonly place: RunPlace;
  readonly reached: Recovery["reached"];
  readonly registration: Registration;
}

function stoppedType(stopped: boolean): "session-stop-failed" | "session-stopped" {
  if (stopped) {
    return "session-stopped";
  }
  return "session-stop-failed";
}

function recoveryOf(stuck: Stuck): Effect.Effect<Recovery, never, Spawner> {
  const { background, fresh, items, place, reached, registration } = stuck;
  function record(event: EventToLog): Effect.Effect<void> {
    return place.log.record(registration.agent, { messages: idsOf(items), ...event });
  }
  return Effect.gen(function* stopStuckSession() {
    yield* record({ type: "session-unreachable" });
    yield* reached("unreachable");
    const run = yield* runBeside({ background: Option.some(background), place, registration });
    const { session, stopped } = yield* background.stop(run);
    yield* record({ session, type: stoppedType(stopped) });
    const closed = Effect.repeat(background.open, { schedule: CLOSED_POLL, until: Option.isNone });
    const closedInTime = yield* Effect.timeoutOption(closed, CLOSED_WITHIN);
    return { canResume: Option.isSome(closedInTime), fresh, reached, record };
  });
}

export { recoveryOf };
