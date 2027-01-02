import { Array as Arr, Effect, Fiber, Function, Option, Stream } from "effect";
import type { BackgroundSessions, LiveDeliveryNeeds } from "./live-delivery-seam.ts";
import type { RunOutput, RunnerLog } from "./runner-log.ts";
import { printErrorLine, printLine, stillJson } from "./output.ts";
import type { CallFailure } from "./adapters/call-failure.ts";
import { ChildProcessSpawner } from "effect/process";
import type { Woken } from "./wake-run-command.ts";
import { commandOf } from "./wake-run-command.ts";
import { problemOf } from "./wake-run-beside.ts";
import { recovering } from "./session-recovery.ts";
import { stoppedByCapInTurn } from "./background-turn.ts";

const SUCCESS = 0;
const FAILED = 1;
const DRAIN_AFTER_EXIT = "1 second";
const SESSION_BUSY = "session-busy";
const MEMORY_CAP = "memory-cap";
const KILLED_EXIT_CODE = 137;

type Needs = ChildProcessSpawner.ChildProcessSpawner | LiveDeliveryNeeds;

interface Woke {
  readonly agent: string;
  readonly messages: readonly number[];
}

function wakeFailed(woke: Woke, { place, recovery, settle }: Woken) {
  return (failed: { readonly message: string }): Effect.Effect<void> =>
    Effect.gen(function* recordWakeFailed() {
      const error: CallFailure = { code: "wake_command_failed", message: failed.message };
      yield* place.log.record(woke.agent, { error, messages: woke.messages, type: "wake-failed" });
      const failure = { exitCode: FAILED, memoryCap: Option.none(), problem: Option.some(failed.message) };
      yield* settle(Option.as(recovery, failure));
      yield* printErrorLine({ ...woke, error });
    });
}

interface Ended {
  readonly capped: boolean;
  readonly exitCode: number;
  readonly output: string;
  readonly problem: Option.Option<string>;
}

function reasonOf({ busy, capped }: { readonly busy: boolean; readonly capped: boolean }): {
  readonly reason?: string;
} {
  if (capped) {
    return { reason: MEMORY_CAP };
  }
  if (busy) {
    return { reason: SESSION_BUSY };
  }
  return {};
}

function errorOf(problem: Option.Option<string>): { readonly error?: CallFailure } {
  return Option.match(problem, {
    onNone: () => ({}),
    onSome: (message) => ({ error: { code: "wake_command_failed", message } }),
  });
}

function exited(woke: Woke, { place, refusedAsBusy, settle }: Woken) {
  const { agent, messages } = woke;
  return ({ capped, exitCode, output, problem }: Ended): Effect.Effect<void> =>
    Effect.gen(function* recordExit() {
      const failed = exitCode !== SUCCESS;
      const busy = failed && !capped && Option.isNone(problem) && refusedAsBusy(output);
      const reason = reasonOf({ busy, capped });
      const memoryCap = Option.filter(place.memory.cap, () => capped);
      yield* place.log.record(agent, { exitCode, messages, ...reason, ...errorOf(problem), type: "exit" });
      yield* settle(Option.liftPredicate({ exitCode, memoryCap, problem }, () => failed && !busy));
      yield* printLine({
        line: { ...woke, exitCode, ...reason, ...errorOf(problem), type: "wake-run" },
        text: stillJson,
      });
    });
}

function startedRun(log: RunnerLog, { agent, messages }: Woke) {
  return ({ file }: RunOutput): Effect.Effect<void> =>
    log.record(agent, { messages, output: file, type: "wake-run-start" });
}

interface Saying {
  readonly exitCode: number;
  readonly output: RunOutput;
  readonly woken: Woken;
}

function saidBy({ exitCode, output, woken }: Saying): Effect.Effect<Pick<Ended, "output" | "problem">, never, Needs> {
  const read = Effect.succeed(exitCode !== SUCCESS || Option.isSome(woken.background));
  return Effect.gen(function* readOutput() {
    const said = yield* Effect.when(output.text, read);
    const text = Option.getOrElse(said, Function.constant(""));
    const problem = yield* problemOf(woken)(text);
    return { output: text, problem };
  });
}

function captured(woken: Woken, woke: Woke): Effect.Effect<Ended, { readonly message: string }, Needs> {
  return Effect.scoped(
    Effect.gen(function* runIntoOutputFile() {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const run = yield* commandOf(woken);
      const output = yield* woken.place.log.runOutput(woken.registration.agent);
      yield* startedRun(woken.place.log, woke)(output);
      const handle = yield* spawner.spawn(run);
      const draining = yield* Effect.forkScoped(Effect.ignore(Stream.runForEach(handle.all, output.write)));
      const ending = yield* Effect.catchIf(
        Effect.map(handle.exitCode, (exitCode) => ({ capped: false, exitCode })),
        woken.place.memory.stoppedByCap,
        () => Effect.succeed({ capped: true, exitCode: KILLED_EXIT_CODE }),
      );
      yield* Effect.timeoutOption(Fiber.join(draining), DRAIN_AFTER_EXIT);
      const said = yield* saidBy({ ...ending, output, woken });
      return { ...ending, ...said };
    }),
  );
}

function followed(woken: Woken, woke: Woke, background: BackgroundSessions) {
  const { log, memory } = woken.place;
  function uncapped(reason: string): Effect.Effect<void> {
    return log.record(woke.agent, { messages: woke.messages, reason, type: "wake-run-memory-uncapped" });
  }
  return (ended: Ended): Effect.Effect<Ended, never, Needs> => {
    if (Option.isSome(ended.problem)) {
      return Effect.succeed({ ...ended, exitCode: Math.max(ended.exitCode, FAILED) });
    }
    if (ended.exitCode !== SUCCESS) {
      return Effect.succeed(ended);
    }
    return Effect.gen(function* followTurn() {
      const capped = yield* stoppedByCapInTurn({ background, memory: memory.sessions, uncapped });
      if (capped) {
        return { ...ended, capped, exitCode: KILLED_EXIT_CODE };
      }
      const problem = yield* background.turnProblem;
      return Option.match(problem, {
        onNone: () => ended,
        onSome: () => ({ ...ended, exitCode: FAILED, problem }),
      });
    });
  };
}

interface Up {
  readonly ended: Ended;
  readonly woken: Woken;
}

type Starting = Effect.Effect<Up, { readonly message: string }, Needs>;

function startedBy(woken: Woken, woke: Woke): Starting {
  return Effect.map(captured(woken, woke), (ended) => ({ ended, woken }));
}

function isUp({ ended }: Up): boolean {
  return ended.exitCode === SUCCESS && !ended.capped && Option.isNone(ended.problem);
}

function startedOrRecovered(woken: Woken, woke: Woke): Starting {
  const resumed = startedBy(woken, woke);
  return Option.match(woken.recovery, {
    onNone: () => resumed,
    onSome: (recovery) =>
      recovering({
        isUp,
        recovery,
        resumed,
        startFresh: ({ background, preface, registration }) =>
          startedBy({ ...woken, background: Option.some(background), preface, registration }, woke),
      }),
  });
}

function throughItsTurn(woken: Woken, woke: Woke): Effect.Effect<Ended, { readonly message: string }, Needs> {
  return Effect.flatMap(startedOrRecovered(woken, woke), ({ ended, woken: started }) =>
    Option.match(started.background, {
      onNone: () => Effect.succeed(ended),
      onSome: (background) => followed(started, woke, background)(ended),
    }),
  );
}

function wakeRun(woken: Woken): Effect.Effect<void, never, Needs> {
  const { items, registration } = woken;
  const woke = { agent: registration.agent, messages: Arr.map(items, ({ message }) => message.id) };
  return Effect.matchEffect(throughItsTurn(woken, woke), {
    onFailure: wakeFailed(woke, woken),
    onSuccess: exited(woke, woken),
  });
}

export { SESSION_BUSY, wakeRun };
