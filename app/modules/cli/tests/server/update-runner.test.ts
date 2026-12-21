import { Array as Arr, Effect, Fiber, FileSystem, Path, Schedule } from "effect";
import type { CliResult, CommandLineNeeds, StartedRunner, TestCookout, WakeBoard } from "../../../testing/server.ts";
import {
  commandLineServices,
  joinWaking,
  mention,
  runCookout,
  serverAnswering,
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
const ONE = 1;
const TWO = 2;
const NEWER = "99.0.0";
const POLL = Schedule.spaced("20 millis");

interface MidRun {
  readonly first: MessageId;
  readonly on: WakeBoard;
  readonly release: Effect.Effect<void>;
  readonly runner: StartedRunner;
}

interface Updating {
  readonly calls: Effect.Effect<readonly string[]>;
  readonly midRun: MidRun;
  readonly updating: Fiber.Fiber<CliResult>;
}

function untilExists(file: string): Effect.Effect<void, never, FileSystem.FileSystem> {
  const exists = Effect.orDie(Effect.flatMap(FileSystem.FileSystem, (fs) => fs.exists(file)));
  return TestClock.withLive(Effect.asVoid(Effect.repeat(exists, { schedule: POLL, until: (found) => found })));
}

function isWakeRun(line: unknown): boolean {
  return typeof line === "object" && line !== null && "type" in line && line.type === "wake-run";
}

const brigidMidRun: Effect.Effect<MidRun, never, Needs> = Effect.gen(function* firstRunGoing() {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const on = yield* wakeBoard;
  const files = { release: path.join(on.folder, "release"), started: path.join(on.folder, "started") };
  yield* joinWaking({
    name: BRIGID,
    on,
    settings: { ack: true, log: path.join(on.folder, "wake.log"), touch: files.started, waitFor: files.release },
  });
  const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
  const first = yield* mention({ ada: on.ada, text: "@brigid one" });
  yield* untilExists(files.started);
  return { first, on, release: Effect.orDie(fs.writeFileString(files.release, "go")), runner };
});

function updatingMidRun(installed: boolean): Effect.Effect<Updating, never, Needs> {
  return Effect.gen(function* updateWhileRunning() {
    const midRun = yield* brigidMidRun;
    const host = yield* serviceHost({ installedWithNpm: true, osRelease: "6.8.0-45-generic\n", platform: "linux" });
    if (installed) {
      yield* runCookout({ args: ["runner", "install"], env: host.env, runnerHost: host.host });
    }
    const registry = yield* serverAnswering({ body: { latest: NEWER } });
    const updating = yield* Effect.forkScoped(
      runCookout({
        args: ["update"],
        env: { ...host.env, COOKOUT_STATE_DIR: midRun.on.folder, NPM_CONFIG_REGISTRY: registry },
        runnerHost: host.host,
      }),
    );
    yield* untilRunnerEvents({ agent: BRIGID, on: midRun.on, type: "runner-stop" });
    return { calls: host.calls, midRun, updating };
  });
}

function wakeRunsOf(runner: StartedRunner): Effect.Effect<readonly unknown[]> {
  return Effect.map(runner.stdoutNow, Arr.filter(isWakeRun));
}

function untilWakeRun(runner: StartedRunner): Effect.Effect<readonly unknown[]> {
  return TestClock.withLive(Effect.repeat(wakeRunsOf(runner), { schedule: POLL, until: Arr.isReadonlyArrayNonEmpty }));
}

it.effect("update restarts a running runner after its wake run ends in time, on the old version", () =>
  Effect.gen(function* inTime() {
    const { midRun, updating } = yield* updatingMidRun(false);
    yield* midRun.release;
    const result = yield* Fiber.join(updating);
    yield* untilRunnerEvents({ agent: BRIGID, count: TWO, on: midRun.on, type: "runner-start" });
    const runs = yield* wakeRunsOf(midRun.runner);

    expect(result).toMatchObject({
      exitCode: EXIT_SUCCESS,
      stdoutJson: {
        runner: "restarted",
        stoppedAtDeadline: [],
        updated: true,
        waitedFor: [{ agent: BRIGID, messages: [midRun.first] }],
      },
    });
    expect(runs).toMatchObject([{ exitCode: EXIT_SUCCESS, messages: [midRun.first] }]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("update stops a wake run still going after 15 minutes, and its mention wakes after the restart", () =>
  Effect.gen(function* atDeadline() {
    const { midRun, updating } = yield* updatingMidRun(false);
    yield* TestClock.adjust("15 minutes");
    const result = yield* Fiber.join(updating);
    yield* untilRunnerEvents({ agent: BRIGID, count: TWO, on: midRun.on, type: "runner-start" });
    yield* midRun.release;
    const runs = yield* untilWakeRun(midRun.runner);

    expect(result).toMatchObject({
      exitCode: EXIT_SUCCESS,
      stdoutJson: {
        runner: "restarted",
        stoppedAtDeadline: [{ agent: BRIGID, messages: [midRun.first] }],
        updated: true,
        waitedFor: [],
      },
    });
    expect(runs).toMatchObject([{ exitCode: EXIT_SUCCESS, messages: [midRun.first] }]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("update drains an installed runner, then restarts it through the service manager", () =>
  Effect.gen(function* installedRunner() {
    const { calls, midRun, updating } = yield* updatingMidRun(true);
    yield* midRun.release;
    const result = yield* Fiber.join(updating);
    const ran = yield* calls;

    expect(result).toMatchObject({
      exitCode: EXIT_SUCCESS,
      stdoutJson: { runner: "restarted", waitedFor: [{ agent: BRIGID, messages: [midRun.first] }] },
    });
    expect(Arr.takeRight(ran, ONE)).toStrictEqual(["systemctl --user restart cookout-runner.service"]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("update with no runner running says so and restarts nothing", () =>
  Effect.gen(function* noRunner() {
    const on = yield* wakeBoard;
    const host = yield* serviceHost({ installedWithNpm: true, platform: "linux" });
    const registry = yield* serverAnswering({ body: { latest: NEWER } });
    const result = yield* runCookout({
      args: ["update"],
      env: { ...host.env, COOKOUT_STATE_DIR: on.folder, NPM_CONFIG_REGISTRY: registry },
      runnerHost: host.host,
    });

    expect(result).toMatchObject({
      exitCode: EXIT_SUCCESS,
      stdoutJson: { runner: "not_running", stoppedAtDeadline: [], updated: true, waitedFor: [] },
    });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
