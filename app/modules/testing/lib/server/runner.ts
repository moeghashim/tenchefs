import { Array as Arr, Deferred, Effect, Fiber, Option, Predicate, Queue, Schema } from "effect";
import type { Console, Scope } from "effect";
import { exitCodeAfter, exitCodeOf, verbLayers } from "./command-line.ts";
import type { CommandLineNeeds } from "./command-line.ts";
import type { RunnerHost } from "./service-host.ts";
import type { ServeLayers } from "../../../cli/server.ts";
import { TestConsole } from "effect/testing";
import { cliBundle } from "./cli-bundle.ts";
import { parseLine } from "./cli.ts";
import { runCookout as runCommandLine } from "../../../cli/server.ts";

interface FakeWakeSettings {
  readonly ack?: boolean;
  readonly exitCode?: number;
  readonly log: string;
  readonly print?: string;
  readonly succeedAfter?: string;
  readonly reply?: string;
  readonly runs?: readonly {
    readonly args: readonly string[];
    readonly env: Readonly<Record<string, string>>;
  }[];
  readonly sdkReply?: string;
  readonly tokenFile?: string;
  readonly touch?: string;
  readonly waitFor?: string;
}

interface StartedRunner {
  readonly exited: Effect.Effect<number>;
  readonly firstStderr: unknown;
  readonly stdoutNow: Effect.Effect<readonly unknown[]>;
  readonly stdoutLines: (count: number) => Effect.Effect<readonly unknown[]>;
  readonly stderrLines: (count: number) => Effect.Effect<readonly unknown[]>;
  readonly stop: Effect.Effect<void>;
  readonly wakeCommandLines: Effect.Effect<readonly unknown[]>;
}

const SESSION_ID_PLACEHOLDER = "{session-id}";
const FIRST = 0;
const encodeSettings = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

function fakeWakeCommand(settings: FakeWakeSettings): Effect.Effect<readonly string[]> {
  return Effect.gen(function* makeFakeWakeCommand() {
    const { fakeWakeCommand: fake, main } = yield* cliBundle;
    const text = yield* Effect.orDie(encodeSettings({ ...settings, cli: main }));
    return [process.execPath, fake, SESSION_ID_PLACEHOLDER, text];
  });
}

function printingWakeCommand(bytes: number): readonly string[] {
  return ["sh", "-c", `cat > /dev/null; head -c ${String(bytes)} /dev/zero`];
}

function lineOf(line: readonly unknown[]): unknown {
  return parseLine(Arr.join(Arr.map(line, String), " "));
}

function waitingOn(printed: Effect.Effect<unknown>) {
  return (lines: readonly unknown[]) =>
    function linesUntil(count: number): Effect.Effect<readonly unknown[]> {
      if (lines.length >= count) {
        return Effect.sync(() => [...lines]);
      }
      return Effect.andThen(printed, () => linesUntil(count));
    };
}

function isWakeCommandLine(line: unknown): boolean {
  return Predicate.hasProperty(line, "wakeCommand");
}

function layersOn(runnerHost: RunnerHost | undefined): ServeLayers {
  return Option.match(Option.fromUndefinedOr(runnerHost), {
    onNone: () => verbLayers,
    onSome: (host) => ({ ...verbLayers, runnerHost: host }),
  });
}

interface RunnerStart {
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly runnerHost?: RunnerHost | undefined;
}

function startRunnerWith({
  args,
  env,
  runnerHost,
}: RunnerStart): Effect.Effect<StartedRunner, never, CommandLineNeeds | Scope.Scope> {
  const runnerStart = exitCodeAfter(runCommandLine(["runner", "start", ...args], layersOn(runnerHost)));
  return Effect.gen(function* startRunnerInProcess() {
    const output = yield* TestConsole.make;
    const first = yield* Deferred.make<unknown>();
    const printed = yield* Queue.unbounded<number>();
    const logged: unknown[] = [];
    const [errored, wakeCommandLines]: readonly [unknown[], unknown[]] = [[], []];
    const console: Console.Console = {
      ...output,
      error: (...line: readonly unknown[]): void => {
        output.error(...line);
        const said = lineOf(line);
        if (isWakeCommandLine(said)) {
          wakeCommandLines.push(said);
          return;
        }
        Queue.offerUnsafe(printed, errored.push(said));
        Deferred.doneUnsafe(first, Effect.succeed(errored[FIRST]));
      },
      log: (...line: readonly unknown[]): void => {
        output.log(...line);
        Queue.offerUnsafe(printed, logged.push(lineOf(line)));
      },
    };
    const running = yield* Effect.forkScoped(exitCodeOf({ console, env, program: runnerStart }));
    const firstStderr = yield* Deferred.await(first);
    const until = waitingOn(Queue.take(printed));
    return {
      exited: Fiber.join(running),
      firstStderr,
      stderrLines: until(errored),
      stdoutLines: until(logged),
      stdoutNow: Effect.sync(() => [...logged]),
      stop: Fiber.interrupt(running),
      wakeCommandLines: Effect.sync(() => [...wakeCommandLines]),
    };
  });
}

function startRunner(
  env: Readonly<Record<string, string>>,
): Effect.Effect<StartedRunner, never, CommandLineNeeds | Scope.Scope> {
  return startRunnerWith({ args: [], env });
}

export {
  type FakeWakeSettings,
  type RunnerStart,
  type StartedRunner,
  fakeWakeCommand,
  printingWakeCommand,
  startRunner,
  startRunnerWith,
};
