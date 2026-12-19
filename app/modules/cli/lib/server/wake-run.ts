import { Array as Arr, Effect, Fiber, Function, Option, Record, Schema, String as Str, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import type { RunOutput, RunnerLog } from "./runner-log.ts";
import { home, proxyEnvironment, wakeRunVariable } from "../../../config/server.ts";
import { printErrorLine, printLine, stillJson } from "./output.ts";
import type { CallFailure } from "./adapters/call-failure.ts";
import type { InboxItem } from "../../../sdk/index.ts";
import type { Registration } from "./registrations.ts";
import type { RunFailure } from "./wake-run-failure.ts";
import type { RunPlace } from "./run-place.ts";

interface Woken {
  readonly items: readonly InboxItem[];
  readonly place: RunPlace;
  readonly refusedAsBusy: (output: string) => boolean;
  readonly registration: Registration;
  readonly settle: (failure: Option.Option<RunFailure>) => Effect.Effect<void>;
}

const SUCCESS = 0;
const FORCE_KILL_AFTER = "5 seconds";
const DRAIN_AFTER_EXIT = "1 second";
const SESSION_BUSY = "session-busy";
const MEMORY_CAP = "memory-cap";
const KILLED_EXIT_CODE = 137;

const encodeLine = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

function setOnly(entries: readonly (readonly [string, string])[]): Readonly<Record<string, string>> {
  return Record.fromEntries(Arr.filter(entries, ([, value]) => Str.isNonEmpty(value)));
}

function runEnvironment({ place, registration }: Woken): Effect.Effect<Readonly<Record<string, string>>> {
  return Effect.gen(function* environmentOfRun() {
    const homeFolder = yield* home;
    const proxies = yield* proxyEnvironment;
    return setOnly([
      ["COOKOUT_STATE_DIR", place.stateFolder],
      ["COOKOUT_URL", registration.url],
      [wakeRunVariable, "1"],
      ["HOME", homeFolder],
      ["HTTPS_PROXY", proxies.httpsProxy],
      ["HTTP_PROXY", proxies.httpProxy],
      ["NO_PROXY", proxies.noProxy],
      ["PATH", registration.path],
      ...place.memory.environment,
    ]);
  }).pipe(Effect.orDie);
}

interface Woke {
  readonly agent: string;
  readonly messages: readonly number[];
}

function wakeFailed(woke: Woke, { place, settle }: Woken) {
  return (failed: { readonly message: string }): Effect.Effect<void> =>
    Effect.gen(function* recordWakeFailed() {
      const error: CallFailure = { code: "wake_command_failed", message: failed.message };
      yield* place.log.record(woke.agent, { error, messages: woke.messages, type: "wake-failed" });
      yield* settle(Option.none());
      yield* printErrorLine({ ...woke, error });
    });
}

interface Ended {
  readonly capped: boolean;
  readonly exitCode: number;
  readonly output: string;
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

function exited(woke: Woke, { place, refusedAsBusy, settle }: Woken) {
  const { agent, messages } = woke;
  return ({ capped, exitCode, output }: Ended): Effect.Effect<void> =>
    Effect.gen(function* recordExit() {
      const failed = exitCode !== SUCCESS;
      const busy = failed && !capped && refusedAsBusy(output);
      const reason = reasonOf({ busy, capped });
      const memoryCap = Option.filter(place.memory.cap, () => capped);
      yield* place.log.record(agent, { exitCode, messages, ...reason, type: "exit" });
      yield* settle(Option.liftPredicate({ exitCode, memoryCap }, () => failed && !busy));
      yield* printLine({ line: { ...woke, exitCode, ...reason, type: "wake-run" }, text: stillJson });
    });
}

function commandOf(woken: Woken): Effect.Effect<ChildProcess.Command> {
  const { items, registration } = woken;
  return Effect.gen(function* makeWakeCommand() {
    const env = yield* runEnvironment(woken);
    const line = yield* Effect.orDie(encodeLine({ items }));
    const [command, ...args] = woken.place.memory.command(registration.wakeCommand);
    return ChildProcess.make(command, args, {
      cwd: registration.directory,
      env,
      extendEnv: false,
      forceKillAfter: FORCE_KILL_AFTER,
      stdin: { stream: Stream.encodeText(Stream.make(`${line}\n`)) },
    });
  });
}

function startedRun(log: RunnerLog, { agent, messages }: Woke) {
  return ({ file }: RunOutput): Effect.Effect<void> =>
    log.record(agent, { messages, output: file, type: "wake-run-start" });
}

function captured(
  woken: Woken,
  woke: Woke,
): Effect.Effect<Ended, { readonly message: string }, ChildProcessSpawner.ChildProcessSpawner> {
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
      const said = yield* Effect.when(output.text, Effect.succeed(ending.exitCode !== SUCCESS));
      return { ...ending, output: Option.getOrElse(said, Function.constant("")) };
    }),
  );
}

function wakeRun(woken: Woken): Effect.Effect<void, never, ChildProcessSpawner.ChildProcessSpawner> {
  const { items, registration } = woken;
  const woke = { agent: registration.agent, messages: Arr.map(items, ({ message }) => message.id) };
  return Effect.matchEffect(captured(woken, woke), {
    onFailure: wakeFailed(woke, woken),
    onSuccess: exited(woke, woken),
  });
}

export { wakeRun };
