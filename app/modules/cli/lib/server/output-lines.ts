import { Console, Effect, Schema } from "effect";
import { withLocalTimes } from "./local-time.ts";

const PRETTY = 2;
const toLine = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));
const toPretty = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown, { space: PRETTY }));

function jsonLine(value: unknown): Effect.Effect<string> {
  return Effect.orDie(toLine(withLocalTimes(value)));
}

function printJsonLine(value: unknown): Effect.Effect<void> {
  return Effect.flatMap(jsonLine(value), Console.log);
}

function printPrettyJson(value: unknown): Effect.Effect<void> {
  return toPretty(withLocalTimes(value)).pipe(Effect.orDie, Effect.flatMap(Console.log));
}

function printText(text: string): Effect.Effect<void> {
  return Console.log(text);
}

function printStderrText(text: string): Effect.Effect<void> {
  return Console.error(text);
}

function printStderrJsonLine(value: unknown): Effect.Effect<void> {
  return Effect.flatMap(jsonLine(value), Console.error);
}

export { jsonLine, printJsonLine, printPrettyJson, printStderrJsonLine, printStderrText, printText };
