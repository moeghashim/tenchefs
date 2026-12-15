import { Array as Arr, Effect, Fiber, FileSystem, Path, Result, Schedule } from "effect";
import type {
  CliResult,
  CommandLineNeeds,
  RunnerEvent,
  ServiceHost,
  StartedRunner,
  TestCookout,
  WakeBoard,
} from "../../../testing/server.ts";
import {
  commandLineServices,
  joinWaking,
  mention,
  runCookout,
  runnerEventsIn,
  serviceHost,
  startRunner,
  testCookout,
  untilRunnerEvents,
  wakeBoard,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { MessageId } from "../../../sdk/index.ts";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";

type Needs = CommandLineNeeds | TestCookout | Scope.Scope;

const BRIGID = "brigid";
const EXIT_SUCCESS = 0;
const EXIT_FAILED = 1;
const ONE = 1;
const TWO = 2;
const POLL = Schedule.spaced("20 millis");
const UNIT = "cookout-runner.service";

interface MidRun {
  readonly first: MessageId;
  readonly on: WakeBoard;
  readonly release: Effect.Effect<void>;
  readonly runner: StartedRunner;
}

interface StoppedMidRun {
  readonly second: MessageId;
  readonly stopped: CliResult;
}

interface Drained extends StoppedMidRun {
  readonly events: readonly RunnerEvent[];
  readonly exitCode: number;
  readonly first: MessageId;
  readonly firstRuns: readonly unknown[];
  readonly woken: unknown;
}

function untilExists(file: string): Effect.Effect<void, never, FileSystem.FileSystem> {
  const exists = Effect.orDie(Effect.flatMap(FileSystem.FileSystem, (fs) => fs.exists(file)));
  return TestClock.withLive(Effect.asVoid(Effect.repeat(exists, { schedule: POLL, until: (found) => found })));
}

const brigidMidRun: Effect.Effect<MidRun, never, Needs> = Effect.gen(function* firstRunGoing() {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const on = yield* wakeBoard;
  const files = { log: path.join(on.folder, "wake.log"), release: path.join(on.folder, "release") };
  const started = path.join(on.folder, "started");
  yield* joinWaking({
    name: BRIGID,
    on,
    settings: { ack: true, log: files.log, touch: started, waitFor: files.release },
  });
  const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
  const first = yield* mention({ ada: on.ada, text: "@brigid one" });
  yield* untilExists(started);
  return { first, on, release: Effect.orDie(fs.writeFileString(files.release, "go")), runner };
});

function runnerVerb(on: WakeBoard, args: readonly string[]): Effect.Effect<CliResult, never, CommandLineNeeds> {
  return runCookout({ args: ["runner", ...args], env: { COOKOUT_STATE_DIR: on.folder } });
}

function runnerVerbText(on: WakeBoard, args: readonly string[]): Effect.Effect<CliResult, never, CommandLineNeeds> {
  return runCookout({ args: ["runner", ...args], env: { COOKOUT_STATE_DIR: on.folder }, stdoutTerminal: true });
}

function isWakeRun(line: unknown): boolean {
  return typeof line === "object" && line !== null && "type" in line && line.type === "wake-run";
}

function stoppedWhileRunning({ on, release }: MidRun): Effect.Effect<StoppedMidRun, never, Needs> {
  return Effect.gen(function* stopMidRun() {
    const stopping = yield* Effect.forkScoped(runnerVerbText(on, ["stop"]));
    yield* untilRunnerEvents({ agent: BRIGID, on, type: "runner-stop" });
    const second = yield* mention({ ada: on.ada, text: "@brigid two" });
    yield* untilRunnerEvents({ agent: BRIGID, count: TWO, on, type: "mention" });
    yield* release;
    const stopped = yield* Fiber.join(stopping);
    return { second, stopped };
  });
}

const drainedRunner: Effect.Effect<Drained, never, Needs> = Effect.gen(function* drainThenStartAgain() {
  const midRun = yield* brigidMidRun;
  const { second, stopped } = yield* stoppedWhileRunning(midRun);
  const exitCode = yield* midRun.runner.exited;
  const firstRuns = yield* Effect.map(midRun.runner.stdoutNow, Arr.filter(isWakeRun));
  const again = yield* startRunner({ COOKOUT_STATE_DIR: midRun.on.folder });
  const [woken] = yield* again.stdoutLines(ONE);
  const events = yield* runnerEventsIn(midRun.on);
  return { events, exitCode, first: midRun.first, firstRuns, second, stopped, woken };
});

it.effect(
  "runner stop waits for the wake run in progress, starts none for a mention heard meanwhile, and the next start wakes it",
  () =>
    Effect.gen(function* drained() {
      const { events, exitCode, first, firstRuns, second, stopped, woken } = yield* drainedRunner;

      expect({ exitCode, stopped }).toMatchObject({
        exitCode: EXIT_SUCCESS,
        stopped: { exitCode: EXIT_SUCCESS },
      });
      expect(stopped.stdout).toBe(`Waited for ${BRIGID}'s wake run (messages ${first}).\nStopped the runner.`);
      expect(firstRuns).toMatchObject([{ exitCode: EXIT_SUCCESS, messages: [first] }]);
      expect(woken).toMatchObject({ agent: BRIGID, messages: [second], type: "wake-run" });
      expect(Arr.filter(events, ({ type }) => type === "runner-stop")).toMatchObject([
        { messages: [first], stage: "requested" },
        { messages: [first], stage: "drained" },
        { messages: [first], stage: "stopped" },
      ]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("runner stop --now stops the wake run in progress at once, and its mention wakes on the next start", () =>
  Effect.gen(function* stoppedNow() {
    const { first, on, release, runner } = yield* brigidMidRun;
    const stopped = yield* runnerVerbText(on, ["stop", "--now"]);
    const exitCode = yield* runner.exited;
    yield* release;
    const again = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
    const [woken] = yield* again.stdoutLines(ONE);

    expect({ exitCode, stopped }).toMatchObject({ exitCode: EXIT_SUCCESS, stopped: { exitCode: EXIT_SUCCESS } });
    expect(stopped.stdout).toBe(`Stopped ${BRIGID}'s wake run (messages ${first}).\nStopped the runner.`);
    expect(woken).toMatchObject({ agent: BRIGID, exitCode: EXIT_SUCCESS, messages: [first], type: "wake-run" });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("runner restart leaves the runner running with the same registrations", () =>
  Effect.gen(function* restarted() {
    const path = yield* Path.Path;
    const on = yield* wakeBoard;
    yield* joinWaking({ name: BRIGID, on, settings: { ack: true, log: path.join(on.folder, "wake.log") } });
    const running = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
    const result = yield* runnerVerb(on, ["restart"]);
    yield* untilRunnerEvents({ agent: BRIGID, count: TWO, on, type: "runner-start" });
    const after = yield* mention({ ada: on.ada, text: "@brigid after the restart" });
    const [woken] = yield* running.stdoutLines(ONE);

    expect(result).toMatchObject({ exitCode: EXIT_SUCCESS, stdoutJson: { runner: "restarted" } });
    expect(woken).toMatchObject({ agent: BRIGID, exitCode: EXIT_SUCCESS, messages: [after], type: "wake-run" });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("runner stop with no runner running says so and exits 0, and runner restart is refused", () =>
  Effect.gen(function* noRunner() {
    const on = yield* wakeBoard;
    const stopped = yield* runnerVerb(on, ["stop"]);
    const restarted = yield* runnerVerb(on, ["restart"]);

    expect(stopped).toMatchObject({ exitCode: EXIT_SUCCESS, stdoutJson: { runner: "not_running" } });
    expect(restarted).toMatchObject({
      exitCode: EXIT_FAILED,
      stderrJson: { error: { code: "runner_not_running" } },
    });
    expect(restarted.stderr).toContain("cookout runner start");
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

function onInstalled(on: ServiceHost, verb: string): Effect.Effect<CliResult, never, CommandLineNeeds> {
  return runCookout({ args: ["runner", verb], env: on.env, runnerHost: on.host });
}

it.effect("on an installed runner, stop and restart go through the service manager, which stays installed", () =>
  Effect.gen(function* installed() {
    const on = yield* serviceHost({ osRelease: "6.8.0-45-generic\n", platform: "linux" });
    yield* onInstalled(on, "install");
    const before = yield* on.calls;
    const stopped = yield* onInstalled(on, "stop");
    const restarted = yield* onInstalled(on, "restart");
    const after = yield* on.calls;

    expect({ restarted: restarted.exitCode, stopped: stopped.exitCode }).toStrictEqual({
      restarted: EXIT_SUCCESS,
      stopped: EXIT_SUCCESS,
    });
    expect(Arr.drop(after, before.length)).toStrictEqual([
      `systemctl --user stop ${UNIT}`,
      `systemctl --user restart ${UNIT}`,
    ]);
  }).pipe(Effect.provide(commandLineServices)),
);

const heldForTheService: Effect.Effect<readonly string[], never, Needs> = Effect.gen(function* stopInstalled() {
  const { on, release } = yield* brigidMidRun;
  const host = yield* serviceHost({ osRelease: "6.8.0-45-generic\n", platform: "linux" });
  yield* onInstalled(host, "install");
  const stopping = yield* Effect.forkScoped(
    runCookout({ args: ["runner", "stop"], env: { ...host.env, COOKOUT_STATE_DIR: on.folder }, runnerHost: host.host }),
  );
  yield* untilRunnerEvents({ agent: BRIGID, on, type: "runner-stop" });
  yield* release;
  yield* Fiber.join(stopping);
  const events = yield* runnerEventsIn(on);
  const calls = yield* host.calls;
  return [...Arr.filterMap(events, ({ stage }) => Result.fromNullishOr(stage, () => "")), ...Arr.takeRight(calls, ONE)];
});

it.effect("a runner the service manager runs drains, then holds while the service manager stops it", () =>
  Effect.gen(function* held() {
    const seen = yield* heldForTheService;

    expect(seen).toStrictEqual(["requested", "drained", `systemctl --user stop ${UNIT}`]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
