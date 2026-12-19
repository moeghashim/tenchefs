import { Array as Arr, Duration, Effect, FileSystem, Path, Schedule } from "effect";
import type {
  BoardAgent,
  ClaudeCodeHome,
  CommandLineNeeds,
  RunnerEvent,
  StartedRunner,
  TestCookout,
  WakeBoard,
} from "../../../testing/server.ts";
import {
  answer,
  claudeCodeHome,
  commandLineServices,
  cuttableLink,
  joinWaking,
  mention,
  mentions,
  startRunner,
  startsIn,
  testCookout,
  untilRunnerEvents,
  wakeBoard,
  wakeLog,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { MessageId } from "../../../messages/index.ts";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";

type Needs = CommandLineNeeds | TestCookout | Scope.Scope;

interface MidRun {
  readonly brigid: BoardAgent;
  readonly first: MessageId;
  readonly home: ClaudeCodeHome;
  readonly log: string;
  readonly on: WakeBoard;
  readonly release: Effect.Effect<void>;
  readonly runner: StartedRunner;
}

const BRIGID = "brigid";
const EXITED_PID = 4_194_305;
const ONE_RUN = 1;
const TWO_RUNS = 2;
const TICK = "5 seconds";
const PAUSE_MILLIS = 5;
const PAUSE = Duration.millis(PAUSE_MILLIS);
const POLL = Schedule.spaced("10 millis");

const tick = Effect.andThen(TestClock.adjust(TICK), TestClock.withLive(Effect.sleep(PAUSE)));

function whilePassingTime<Value, Requirements>(
  effect: Effect.Effect<Value, never, Requirements>,
): Effect.Effect<Value, never, Requirements> {
  return Effect.raceFirst(effect, Effect.andThen(Effect.forever(tick), Effect.never));
}

function untilExists(file: string): Effect.Effect<void, never, FileSystem.FileSystem> {
  const exists = Effect.orDie(Effect.flatMap(FileSystem.FileSystem, (fs) => fs.exists(file)));
  return TestClock.withLive(Effect.asVoid(Effect.repeat(exists, { schedule: POLL, until: (found) => found })));
}

function eventsOf(on: WakeBoard, type: string): Effect.Effect<readonly RunnerEvent[], never, Needs> {
  return Effect.map(untilRunnerEvents({ agent: BRIGID, on, type }), (events) =>
    Arr.filter(events, (event) => event.agent === BRIGID),
  );
}

function deliveries(events: readonly RunnerEvent[]): readonly RunnerEvent[] {
  const kinds = new Set(["delivered-live", "fell-back"]);
  return Arr.filter(events, ({ type }) => kinds.has(type));
}

function wakeFiles(path: Path.Path, folder: string): { log: string; release: string; started: string } {
  return {
    log: path.join(folder, "wake.log"),
    release: path.join(folder, "release"),
    started: path.join(folder, "started"),
  };
}

const brigidMidRun: Effect.Effect<MidRun, never, Needs> = Effect.gen(function* firstRunGoing() {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const on = yield* wakeBoard;
  const { log, release, started } = wakeFiles(path, on.folder);
  const brigid = yield* joinWaking({
    name: BRIGID,
    on,
    settings: { ack: true, log, touch: started, waitFor: release },
  });
  const home = yield* claudeCodeHome({ harnessSession: brigid.harnessSession, pid: EXITED_PID });
  const runner = yield* startRunner({ CLAUDE_CONFIG_DIR: home.folder, COOKOUT_STATE_DIR: on.folder });
  const first = yield* mention({ ada: on.ada, text: "@brigid start a run" });
  yield* untilExists(started);
  return { brigid, first, home, log, on, release: Effect.orDie(fs.writeFileString(release, "go")), runner };
});

interface Reconnected {
  readonly log: string;
  readonly runner: StartedRunner;
  readonly waiting: readonly MessageId[];
}

const mentionedWhileDropped: Effect.Effect<Reconnected, never, Needs> = Effect.gen(function* dropAndMention() {
  const path = yield* Path.Path;
  const board = yield* wakeBoard;
  const link = yield* cuttableLink(board.url);
  const [on, log] = [{ ...board, url: link.url }, path.join(board.folder, "wake.log")];
  yield* joinWaking({ name: BRIGID, on, settings: { ack: true, log } });
  yield* mention({ ada: on.ada, text: "no mention, so the board has a message to resume from" });
  const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
  yield* link.cut;
  const waiting = yield* mentions({ ada: on.ada, texts: ["@brigid one", "@brigid two"] });
  return { log, runner, waiting };
});

it.effect("mentions the board replays one by one after a dropped connection go into one wake run together", () =>
  Effect.gen(function* replayedTogether() {
    const { log, runner, waiting } = yield* mentionedWhileDropped;
    const lines = yield* whilePassingTime(runner.stdoutLines(ONE_RUN));
    const starts = yield* Effect.map(wakeLog(log), startsIn);

    expect(lines).toStrictEqual([{ agent: BRIGID, exitCode: 0, messages: waiting, type: "wake-run" }]);
    expect(starts).toStrictEqual([waiting]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("two mentions waiting when the runner starts go into one wake run, both on its stdin", () =>
  Effect.gen(function* waitingAtStart() {
    const path = yield* Path.Path;
    const on = yield* wakeBoard;
    const log = path.join(on.folder, "wake.log");
    yield* joinWaking({ name: BRIGID, on, settings: { ack: true, log } });
    const waiting = yield* mentions({ ada: on.ada, texts: ["@brigid one", "@brigid two"] });
    const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
    const lines = yield* runner.stdoutLines(ONE_RUN);
    const runs = yield* wakeLog(log);

    expect(lines).toStrictEqual([{ agent: BRIGID, exitCode: 0, messages: waiting, type: "wake-run" }]);
    expect(Arr.filter(runs, ({ event }) => event === "start")).toMatchObject([
      { inbox: { items: Arr.map(waiting, (id) => ({ message: { id }, reasons: ["mention"] })) } },
    ]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

interface IntoTheRun {
  readonly delivered: readonly RunnerEvent[];
  readonly during: MessageId;
  readonly line: string;
}

function deliveredDuring({ brigid, home, on }: MidRun): Effect.Effect<IntoTheRun, never, Needs> {
  return Effect.gen(function* mentionTheRunningSession() {
    yield* home.runningAs(process.pid);
    const during = yield* mention({ ada: on.ada, text: "@brigid while you run" });
    const line = yield* home.nextLine;
    yield* answer(() => brigid.agent.client.ack(during));
    const delivered = yield* whilePassingTime(eventsOf(on, "delivered-live"));
    return { delivered, during, line };
  });
}

function afterTheRun({ home, on, release, runner }: MidRun): Effect.Effect<MessageId, never, Needs> {
  return Effect.gen(function* mentionOnceTheRunEnds() {
    yield* Effect.andThen(release, runner.stdoutLines(ONE_RUN));
    yield* home.runningAs(EXITED_PID);
    return yield* mention({ ada: on.ada, text: "@brigid after the run" });
  });
}

it.effect("a mention during a wake run goes into the running session, and no run carries it afterwards", () =>
  Effect.gen(function* deliveredIntoTheRun() {
    const midRun = yield* brigidMidRun;
    const { delivered, during, line } = yield* deliveredDuring(midRun);
    const after = yield* afterTheRun(midRun);
    const lines = yield* midRun.runner.stdoutLines(TWO_RUNS);
    const starts = yield* Effect.map(wakeLog(midRun.log), startsIn);

    expect(line).toContain(String(during));
    expect(deliveries(delivered)).toMatchObject([
      { messages: [midRun.first], reason: "session-closed", type: "fell-back" },
      { messages: [during], type: "delivered-live" },
    ]);
    expect(lines).toMatchObject([
      { messages: [midRun.first], type: "wake-run" },
      { messages: [after], type: "wake-run" },
    ]);
    expect(starts).toStrictEqual([[midRun.first], [after]]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

function fellBackFor(ids: readonly MessageId[]): unknown[] {
  return Arr.map(ids, (id): unknown =>
    expect.objectContaining({ messages: [id], reason: "session-closed", type: "fell-back" }),
  );
}

it.effect("mentions during a wake run whose session can't be reached go into the next run, together", () =>
  Effect.gen(function* batchedForTheNextRun() {
    const { first, home, log, on, release, runner } = yield* brigidMidRun;
    const during = yield* mentions({ ada: on.ada, texts: ["@brigid two", "@brigid three"] });
    yield* runner.stdoutLines(TWO_RUNS);
    const lines = yield* Effect.andThen(release, runner.stdoutLines(TWO_RUNS + TWO_RUNS));
    const events = yield* eventsOf(on, "exit");
    const [starts, sent] = yield* Effect.all([Effect.map(wakeLog(log), startsIn), home.lines], { concurrency: 1 });

    expect(Arr.drop(lines, TWO_RUNS)).toMatchObject([
      { messages: [first], type: "wake-run" },
      { messages: during, type: "wake-run" },
    ]);
    expect(deliveries(events)).toStrictEqual(expect.arrayContaining(fellBackFor([first, ...during])));
    expect(starts).toStrictEqual([[first], during]);
    expect(sent).toStrictEqual([]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
