import { Array as Arr, Console, Context, Effect, Option, Predicate, Schema, String as Str } from "effect";
import type { Call, CallFailure } from "./adapters/sdk.ts";
import { CliOutput, Flag, GlobalFlag } from "effect/cli";
import type { AgentSessionStateNeeds } from "./agent-session-state.ts";
import { callServer } from "./adapters/sdk.ts";
import { harnessEnvironment } from "../../../config/server.ts";
import { harnessSessionIn } from "../../../config/index.ts";

class CommandFailed extends Schema.TaggedError<CommandFailed>()("CommandFailed", {
  code: Schema.String,
  exitCode: Schema.optional(Schema.Int),
}) {}

const EXIT_FAILURE = 1;

const isCommandFailed = Schema.is(CommandFailed);

function exitCodeFor(failure: unknown): number {
  if (isCommandFailed(failure) && Predicate.isNumber(failure.exitCode)) {
    return failure.exitCode;
  }
  return EXIT_FAILURE;
}

const PRETTY = 2;
const toLine = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));
const toPretty = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown, { space: PRETTY }));

type OutputFormat = "json" | "text";

const StderrTerminal = Context.Reference<boolean>("cookout/cli/StderrTerminal", { defaultValue: () => false });

const ErrorFormat = Context.Reference<OutputFormat>("cookout/cli/ErrorFormat", { defaultValue: () => "json" });

const JSON_FLAG = "--json";
const END_OF_FLAGS = "--";

const jsonOutput = GlobalFlag.Setting("json")({
  flag: Flag.Boolean("json").pipe(
    Flag.withDefault(false),
    Flag.withDescription("Print errors and warnings as JSON, as when piped or run by an agent."),
  ),
});

function asksForJson(args: readonly string[]): boolean {
  return Arr.contains(
    Arr.takeWhile(args, (arg) => arg !== END_OF_FLAGS),
    JSON_FLAG,
  );
}

function formatFor(args: readonly string[], terminal: boolean): Effect.Effect<OutputFormat> {
  return Effect.map(Effect.orDie(harnessEnvironment), (markers): OutputFormat => {
    const inHarness = Predicate.isString(harnessSessionIn(markers).harness);
    if (terminal && !inHarness && !asksForJson(args)) {
      return "text";
    }
    return "json";
  });
}

function withOutputFormat(args: readonly string[]) {
  return <Value, Failure, Needs>(effect: Effect.Effect<Value, Failure, Needs>): Effect.Effect<Value, Failure, Needs> =>
    Effect.gen(function* inFormat() {
      const terminal = yield* StderrTerminal;
      const format = yield* formatFor(args, terminal);
      return yield* Effect.provideService(effect, ErrorFormat, format);
    });
}

const isErrorLine = Schema.is(Schema.Struct({ error: Schema.Struct({ code: Schema.String, message: Schema.String }) }));
const isWarningLine = Schema.is(Schema.Struct({ warning: Schema.String }));

function textOf(line: Readonly<Record<string, unknown>>): Option.Option<string> {
  return Option.orElse(
    Option.map(Option.liftPredicate(line, isErrorLine), ({ error }) => `Error: ${error.message} (${error.code})`),
    () => Option.map(Option.liftPredicate(line, isWarningLine), ({ warning }) => `Warning: ${warning}`),
  );
}

function printLine(line: Readonly<Record<string, unknown>>): Effect.Effect<void> {
  return toLine(line).pipe(Effect.orDie, Effect.flatMap(Console.log));
}

function printErrorLine(line: Readonly<Record<string, unknown>>): Effect.Effect<void> {
  return Effect.gen(function* printStderrLine() {
    const format = yield* ErrorFormat;
    const text = Option.filter(textOf(line), () => format === "text");
    return yield* Option.match(text, {
      onNone: () => toLine(line).pipe(Effect.orDie, Effect.flatMap(Console.error)),
      onSome: Console.error,
    });
  });
}

function printWarning(warning: string): Effect.Effect<void> {
  return printErrorLine({ warning });
}

function presentInvalid(event: CliOutput.Presenter.InvalidInvocation): Effect.Effect<void> {
  return Effect.gen(function* presentUsage() {
    const formatter = yield* CliOutput.Formatter;
    const errors = formatter.formatErrors(event.errors);
    const help = formatter.formatHelpDoc(event.helpDoc);
    const format = yield* ErrorFormat;
    if (format === "text") {
      yield* Console.error(`${Str.trim(errors)}\n\n${help}`);
      return;
    }
    yield* printErrorLine({ error: { code: "usage", message: `${errors}\n\n${help}` } });
  });
}

const jsonPresenter: CliOutput.Presenter = {
  present: (event) => {
    if (event._tag === "InvalidInvocation") {
      return presentInvalid(event);
    }
    return CliOutput.defaultPresenter.present(event);
  },
};

function withJsonPresenter<Value, Failure, Needs>(
  effect: Effect.Effect<Value, Failure, Needs>,
): Effect.Effect<Value, Failure, Needs> {
  return Effect.provideService(effect, CliOutput.Presenter, jsonPresenter);
}

const usageFailed = Effect.fail(CommandFailed.make({ code: "usage" }));

function printAnswer(value: unknown): Effect.Effect<void> {
  return toPretty(value).pipe(Effect.orDie, Effect.flatMap(Console.log));
}

function refused(error: CallFailure): Effect.Effect<never, CommandFailed> {
  return Effect.andThen(printErrorLine({ error }), Effect.fail(CommandFailed.make({ code: error.code })));
}

function answered<Value, Needs = AgentSessionStateNeeds>(
  effect: Effect.Effect<Value, CallFailure, Needs>,
): Effect.Effect<void, CommandFailed, Needs> {
  return Effect.matchEffect(effect, { onFailure: refused, onSuccess: printAnswer });
}

function answer<Value>(call: Call<Value>): Effect.Effect<void, CommandFailed, AgentSessionStateNeeds> {
  return answered(callServer(call));
}

export {
  CommandFailed,
  StderrTerminal,
  jsonOutput,
  withOutputFormat,
  answer,
  answered,
  exitCodeFor,
  printAnswer,
  printErrorLine,
  printLine,
  printWarning,
  refused,
  usageFailed,
  withJsonPresenter,
};
