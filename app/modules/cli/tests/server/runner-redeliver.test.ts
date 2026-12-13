import type { BoardAgent, CommandLineNeeds, TestCookout, WakeBoard } from "../../../testing/server.ts";
import { Effect, FileSystem, Path } from "effect";
import {
  commandLineServices,
  joinWaking,
  mention,
  redeliverOn,
  startRunner,
  testCookout,
  wakeBoard,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Scope } from "effect";

type Needs = CommandLineNeeds | TestCookout | Scope.Scope;

const BRIGID = "brigid";
const CIAN = "cian";
const TWO_RUNS = 2;
const THREE_RUNS = 3;
const FOUR_RUNS = 4;
const FIVE_RUNS = 5;
const SIX_RUNS = 6;
const EXIT_FAILED = 1;
const EXIT_SUCCESS = 0;
const NONE = 0;
const ONE = 1;

function fixedFile(path: Path.Path, on: WakeBoard, name: string): string {
  return path.join(on.folder, `${name}.fixed`);
}

function failingUntilFixed(on: WakeBoard, name: string): Effect.Effect<BoardAgent, never, Needs> {
  return Effect.gen(function* joinFailing() {
    const path = yield* Path.Path;
    const log = path.join(on.folder, `${name}.wake.log`);
    return yield* joinWaking({
      name,
      on,
      settings: { ack: true, exitCode: EXIT_FAILED, log, succeedAfter: fixedFile(path, on, name) },
    });
  });
}

function fix(on: WakeBoard, name: string): Effect.Effect<void, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* writeFixed() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* Effect.orDie(fs.writeFileString(fixedFile(path, on, name), "yes"));
  });
}

interface Succeeded {
  readonly agent: string;
  readonly exitCode: number;
  readonly messages: readonly unknown[];
  readonly type: string;
}

function succeeded(agent: string, message: unknown): Succeeded {
  return { agent, exitCode: EXIT_SUCCESS, messages: [message], type: "wake-run" };
}

it.effect("a mention whose two wake runs failed gets a third run after runner redeliver", () =>
  Effect.gen(function* thirdRun() {
    const on = yield* wakeBoard;
    yield* failingUntilFixed(on, BRIGID);
    const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
    const first = yield* mention({ ada: on.ada, text: "@brigid fail until fixed" });
    const failed = yield* runner.stdoutLines(TWO_RUNS);
    yield* fix(on, BRIGID);
    const result = yield* redeliverOn({ on });
    const lines = yield* runner.stdoutLines(THREE_RUNS);

    expect({ failed, lines: lines.slice(TWO_RUNS), result }).toMatchObject({
      failed: [
        { exitCode: EXIT_FAILED, messages: [first] },
        { exitCode: EXIT_FAILED, messages: [first] },
      ],
      lines: [succeeded(BRIGID, first)],
      result: { exitCode: EXIT_SUCCESS, lines: [{ agent: BRIGID, redelivered: ONE }] },
    });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("runner redeliver --agent forgets the run counts of that agent's undelivered mentions only", () =>
  Effect.gen(function* oneAgent() {
    const on = yield* wakeBoard;
    yield* Effect.andThen(failingUntilFixed(on, BRIGID), failingUntilFixed(on, CIAN));
    const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
    const first = yield* mention({ ada: on.ada, text: "@brigid @cian fail until fixed" });
    yield* Effect.andThen(runner.stdoutLines(FOUR_RUNS), Effect.andThen(fix(on, BRIGID), fix(on, CIAN)));
    const brigidOnly = yield* redeliverOn({ args: ["--agent", BRIGID], on });
    const fifth = yield* runner.stdoutLines(FIVE_RUNS);
    const everyone = yield* redeliverOn({ on });
    const sixth = yield* runner.stdoutLines(SIX_RUNS);

    expect({
      brigidOnly: brigidOnly.lines,
      everyone: everyone.lines,
      fifth: fifth.slice(FOUR_RUNS),
      sixth: sixth.slice(FIVE_RUNS),
    }).toStrictEqual({
      brigidOnly: [{ agent: BRIGID, redelivered: ONE }],
      everyone: [
        { agent: BRIGID, redelivered: NONE },
        { agent: CIAN, redelivered: ONE },
      ],
      fifth: [succeeded(BRIGID, first)],
      sixth: [succeeded(CIAN, first)],
    });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("runner redeliver with no runner running is refused with runner_not_running", () =>
  Effect.gen(function* noRunner() {
    const on = yield* wakeBoard;
    yield* failingUntilFixed(on, BRIGID);
    const result = yield* redeliverOn({ on });

    expect(result).toMatchObject({
      exitCode: EXIT_FAILED,
      lines: [],
      stderrJson: { error: { code: "runner_not_running" } },
    });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect(
  "runner redeliver --agent naming an agent the running runner isn't waking is refused with not_registered",
  () =>
    Effect.gen(function* notWaking() {
      const on = yield* wakeBoard;
      yield* failingUntilFixed(on, BRIGID);
      yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
      const result = yield* redeliverOn({ args: ["--agent", CIAN], on });

      expect(result).toMatchObject({
        exitCode: EXIT_FAILED,
        lines: [],
        stderrJson: { error: { code: "not_registered" } },
      });
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a runner that can't listen on runner.sock says so on stderr, and runner redeliver finds no runner", () =>
  Effect.gen(function* cantListen() {
    const on = yield* wakeBoard;
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* Effect.orDie(fs.makeDirectory(path.join(on.folder, "runner.sock", "taken"), { recursive: true }));
    const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
    const [said] = yield* runner.stderrLines(ONE);
    const result = yield* redeliverOn({ on });

    expect({ code: result.stderrJson, said }).toMatchObject({
      code: { error: { code: "runner_not_running" } },
      said: { error: { code: "cli_error" } },
    });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect(
  "in a terminal, runner redeliver prints a line for each agent given a new wake run, or Nothing undelivered.",
  () =>
    Effect.gen(function* redeliverText() {
      const on = yield* wakeBoard;
      yield* Effect.andThen(failingUntilFixed(on, BRIGID), failingUntilFixed(on, CIAN));
      yield* mention({ ada: on.ada, text: "@brigid fail until fixed" });
      yield* mention({ ada: on.ada, text: "@brigid @cian fail again" });
      const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
      yield* Effect.andThen(runner.stdoutLines(FOUR_RUNS), Effect.andThen(fix(on, BRIGID), fix(on, CIAN)));
      const redelivered = yield* redeliverOn({ on, stdoutTerminal: true });
      yield* runner.stdoutLines(SIX_RUNS);
      const nothing = yield* redeliverOn({ on, stdoutTerminal: true });

      expect({ nothing: nothing.stdout, redelivered: redelivered.stdout }).toStrictEqual({
        nothing: "Nothing undelivered.",
        redelivered:
          `Gave ${BRIGID} a new wake run for 2 undelivered mentions.\n` +
          `Gave ${CIAN} a new wake run for 1 undelivered mention.`,
      });
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
