import type { BoardAgent, WakeBoard } from "./wake-board.ts";
import { Duration, Effect, Path } from "effect";
import { eventsOfKind, untilRunnerEvents } from "./runner-events.ts";
import { joinWaking, mention } from "./wake-agents.ts";
import type { CommandLineNeeds } from "./command-line.ts";
import type { FakeClaude } from "./fake-claude.ts";
import type { RunnerStart } from "./runner.ts";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";
import type { TestCookout } from "./cookout.ts";
import { answer } from "./calls.ts";
import { fakeClaude } from "./fake-claude.ts";
import { startRunnerWith } from "./runner.ts";
import { wakeBoard } from "./wake-board.ts";

type Needs = CommandLineNeeds | TestCookout | Scope.Scope;

const BRIGID = "brigid";
const ONE = 1;
const TICK = "1 second";
const PAUSE_MILLIS = 5;
const PAUSE = Duration.millis(PAUSE_MILLIS);

interface BackgroundAgent {
  readonly brigid: BoardAgent;
  readonly claude: FakeClaude;
  readonly on: WakeBoard;
  readonly runner: Effect.Success<ReturnType<typeof startRunnerWith>>;
}

interface Starting extends Pick<RunnerStart, "runnerHost"> {
  readonly command?: (claude: FakeClaude) => readonly string[];
  readonly env?: Readonly<Record<string, string>>;
}

const tick = Effect.andThen(TestClock.adjust(TICK), TestClock.withLive(Effect.sleep(PAUSE)));

function whilePassingTime<Value, Requirements>(
  effect: Effect.Effect<Value, never, Requirements>,
): Effect.Effect<Value, never, Requirements> {
  return Effect.raceFirst(effect, Effect.andThen(Effect.forever(tick), Effect.never));
}

function backgroundAgent({
  command = (claude) => claude.command,
  env = {},
  runnerHost,
}: Starting): Effect.Effect<BackgroundAgent, never, Needs> {
  return Effect.gen(function* brigidStartingInTheBackground() {
    const path = yield* Path.Path;
    const on = yield* wakeBoard;
    const claude = yield* fakeClaude;
    const settings = { log: path.join(on.folder, "wake.log") };
    const brigid = yield* joinWaking({ command: command(claude), name: BRIGID, on, settings });
    const runner = yield* startRunnerWith({
      args: [],
      env: { CLAUDE_CONFIG_DIR: claude.folder, COOKOUT_STATE_DIR: on.folder, ...env },
      runnerHost,
    });
    return { brigid, claude, on, runner };
  });
}

interface Awaiting {
  readonly count?: number;
  readonly live: BackgroundAgent;
  readonly type: string;
}

function untilEventsNow({ count = ONE, live, type }: Awaiting): ReturnType<typeof untilRunnerEvents> {
  return Effect.map(
    untilRunnerEvents({ agent: BRIGID, count, on: live.on, type }),
    eventsOfKind({ agent: BRIGID, type }),
  );
}

function untilEvents(awaiting: Awaiting): ReturnType<typeof untilRunnerEvents> {
  return whilePassingTime(untilEventsNow(awaiting));
}

interface Acking {
  readonly id: Effect.Success<ReturnType<typeof mention>>;
  readonly live: BackgroundAgent;
}

function ackAs({ id, live }: Acking): Effect.Effect<void> {
  return Effect.asVoid(answer(() => live.brigid.agent.client.ack(id)));
}

function turnTaken({ id, live }: Acking): Effect.Effect<void, never, Needs> {
  return Effect.gen(function* takeOneTurn() {
    yield* live.claude.until("turn");
    yield* ackAs({ id, live });
    yield* live.claude.mark("end-turn");
    yield* untilEvents({ live, type: "exit" });
  });
}

function wokenOnce(live: BackgroundAgent): Effect.Effect<Acking["id"], never, Needs> {
  return Effect.gen(function* oneTurn() {
    const id = yield* mention({ ada: live.on.ada, text: "@brigid start the long job" });
    yield* turnTaken({ id, live });
    return id;
  });
}

export {
  type BackgroundAgent,
  ackAs,
  backgroundAgent,
  turnTaken,
  untilEvents,
  untilEventsNow,
  whilePassingTime,
  wokenOnce,
};
