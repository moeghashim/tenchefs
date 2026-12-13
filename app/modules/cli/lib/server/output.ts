import { Array as Arr, Console, Context, Effect, Function, Option, Predicate, Schema, String as Str } from "effect";
import type { Call, CallFailure } from "./adapters/sdk.ts";
import { CliOutput, Flag, GlobalFlag } from "effect/cli";
import { printJsonLine, printText } from "./output-lines.ts";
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

const StdoutTerminal = Context.Reference<boolean>("cookout/cli/StdoutTerminal", { defaultValue: () => false });

const jsonByDefault = Function.constant<OutputFormat>("json");

const ErrorFormat = Context.Reference<OutputFormat>("cookout/cli/ErrorFormat", { defaultValue: jsonByDefault });

const ResultFormat = Context.Reference<OutputFormat>("cookout/cli/ResultFormat", { defaultValue: jsonByDefault });

type TextForm<Value> = (value: Value) => string;

const JSON_FLAG = "--json";
const END_OF_FLAGS = "--";

const jsonOutput = GlobalFlag.Setting("json")({
  flag: Flag.Boolean("json").pipe(
    Flag.withDefault(false),
    Flag.withDescription("Print results, errors and warnings as JSON, as when piped or run by an agent."),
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
      const stderrTerminal = yield* StderrTerminal;
      const stdoutTerminal = yield* StdoutTerminal;
      const errorFormat = yield* formatFor(args, stderrTerminal);
      const resultFormat = yield* formatFor(args, stdoutTerminal);
      return yield* effect.pipe(
        Effect.provideService(ErrorFormat, errorFormat),
        Effect.provideService(ResultFormat, resultFormat),
      );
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

interface Printed<Value> {
  readonly json: Effect.Effect<void>;
  readonly text: TextForm<Value>;
  readonly value: Value;
}

const stillJson: TextForm<unknown> = String;

function inResultFormat<Value>({ json, text, value }: Printed<Value>): Effect.Effect<void> {
  return Effect.flatMap(ResultFormat, (format) => {
    if (format === "text" && text !== stillJson) {
      return printText(text(value));
    }
    return json;
  });
}

function printLine<Line>({ line, text }: { readonly line: Line; readonly text: TextForm<Line> }): Effect.Effect<void> {
  return inResultFormat({ json: printJsonLine(line), text, value: line });
}

function printStillJsonLine(line: unknown): Effect.Effect<void> {
  return printLine({ line, text: stillJson });
}

function printLines<Line>({
  lines,
  text,
}: {
  readonly lines: readonly Line[];
  readonly text: TextForm<readonly Line[]>;
}): Effect.Effect<void> {
  const json = Effect.forEach(lines, printJsonLine, { concurrency: 1, discard: true });
  return inResultFormat({ json, text, value: lines });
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

function printAnswer<Value>({
  text,
  value,
}: {
  readonly text: TextForm<Value>;
  readonly value: Value;
}): Effect.Effect<void> {
  const json = toPretty(value).pipe(Effect.orDie, Effect.flatMap(Console.log));
  return inResultFormat({ json, text, value });
}

function refused(error: CallFailure): Effect.Effect<never, CommandFailed> {
  return Effect.andThen(printErrorLine({ error }), Effect.fail(CommandFailed.make({ code: error.code })));
}

function answered<Value, Needs = AgentSessionStateNeeds>({
  effect,
  text,
}: {
  readonly effect: Effect.Effect<Value, CallFailure, Needs>;
  readonly text: TextForm<Value>;
}): Effect.Effect<void, CommandFailed, Needs> {
  return Effect.matchEffect(effect, { onFailure: refused, onSuccess: (value) => printAnswer({ text, value }) });
}

function answer<Value>({
  call,
  text,
}: {
  readonly call: Call<Value>;
  readonly text: TextForm<Value>;
}): Effect.Effect<void, CommandFailed, AgentSessionStateNeeds> {
  return answered({ effect: callServer(call), text });
}

export { printStderrText, printText } from "./output-lines.ts";

export {
  CommandFailed,
  ResultFormat,
  StderrTerminal,
  StdoutTerminal,
  jsonOutput,
  withOutputFormat,
  answer,
  answered,
  exitCodeFor,
  printAnswer,
  printErrorLine,
  printLine,
  printLines,
  printStillJsonLine,
  printWarning,
  stillJson,
  refused,
  usageFailed,
  withJsonPresenter,
};
