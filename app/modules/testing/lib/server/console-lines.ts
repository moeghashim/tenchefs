import { Array as Arr, Console, Deferred, Effect, Option, Schedule, Schema, String as Str } from "effect";
import { TestClock, TestConsole } from "effect/testing";
import { firstAdminName } from "../../../identities/index.ts";
import { parseLine } from "./cli.ts";
import { sessionFromLoginLink } from "../../../../../scripts/lib/login-link-session.ts";

interface Watched<During> {
  readonly during: During;
  readonly stderrLines: readonly string[];
  readonly stdoutJson: readonly unknown[];
  readonly stdoutLines: readonly string[];
}

function textOf(lines: readonly unknown[]): string {
  return Arr.join(Arr.map(lines, String), "\n");
}

const PRINTED_EVERY = "2 millis";

function linesOnce(printed: Effect.Effect<readonly unknown[]>): (text: string) => Effect.Effect<readonly string[]> {
  return (text) =>
    printed.pipe(
      Effect.map((lines) => Arr.filter(Arr.map(lines, String), Str.includes(text))),
      Effect.repeat({ schedule: Schedule.spaced(PRINTED_EVERY), until: Arr.isReadonlyArrayNonEmpty }),
      TestClock.withLive,
    );
}

function linesLogged<Failure, Services>(
  effect: Effect.Effect<void, Failure, Services>,
): Effect.Effect<readonly unknown[], Failure, Services> {
  return Effect.gen(function* captureLogged() {
    const console = yield* TestConsole.make;
    yield* Effect.provideService(effect, Console.Console, console);
    return yield* console.logLines;
  });
}

interface SignallingConsole {
  readonly console: Console.Console;
  readonly errors: Effect.Effect<readonly string[]>;
  readonly printed: Effect.Effect<readonly unknown[]>;
  readonly watching: Effect.Effect<string>;
}

function watched<During>({
  during,
  errors,
  lines,
}: {
  readonly during: During;
  readonly errors: readonly unknown[];
  readonly lines: readonly unknown[];
}): Watched<During> {
  const stdoutLines = Arr.map(lines, String);
  const stderrLines = Arr.map(errors, String);
  return { during, stderrLines, stdoutJson: Arr.map(stdoutLines, (line) => parseLine(line)), stdoutLines };
}

function signallingConsole(lines: number): Effect.Effect<SignallingConsole> {
  return Effect.gen(function* makeSignallingConsole() {
    const output = yield* TestConsole.make;
    const watching = yield* Deferred.make<string>();
    const printed = yield* Deferred.make<readonly unknown[]>();
    const logged: unknown[] = [];
    const errored: string[] = [];
    const console: Console.Console = {
      ...output,
      error: (...line: readonly unknown[]): void => {
        output.error(...line);
        errored.push(textOf(line));
        Deferred.doneUnsafe(watching, Effect.succeed(textOf(line)));
      },
      log: (...line: readonly unknown[]): void => {
        output.log(...line);
        logged.push(textOf(line));
        if (logged.length >= lines) {
          Deferred.doneUnsafe(printed, Effect.succeed(logged));
        }
      },
    };
    return {
      console,
      errors: Effect.sync(() => [...errored]),
      printed: Deferred.await(printed),
      watching: Deferred.await(watching),
    };
  });
}

interface Printed {
  readonly lines: readonly unknown[];
  readonly url: string;
}

const NO_SESSION = "";
const isSetupLine = Schema.is(Schema.Struct({ setupLink: Schema.String }));

function setupLinkSession({ lines, url }: Printed): Effect.Effect<string> {
  return Option.match(Arr.findFirst(lines, isSetupLine), {
    onNone: () => Effect.succeed(NO_SESSION),
    onSome: ({ setupLink }) =>
      Effect.promise(() => sessionFromLoginLink({ link: setupLink, name: firstAdminName, url })),
  });
}

export { type Watched, linesLogged, linesOnce, setupLinkSession, signallingConsole, textOf, watched };
export { parseLine } from "./cli.ts";
