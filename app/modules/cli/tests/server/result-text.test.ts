import type { CliResult, CommandLineNeeds } from "../../../testing/server.ts";
import { Effect, Schema, String as Str } from "effect";
import {
  TestCookout,
  answer,
  asPrinted,
  commandLineServices,
  runCookout,
  testCookout,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

type Env = Readonly<Record<string, string>>;

interface Formats {
  readonly inHarness: CliResult;
  readonly onTerminal: CliResult;
  readonly piped: CliResult;
  readonly withJson: CliResult;
}

const ONE_AT_A_TIME = { concurrency: 1 } as const;
const PRETTY = 2;
const toPretty = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown, { space: PRETTY }));
const IN_CLAUDE_CODE = { CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: "session-1203", COOKOUT_ALLOW_HUMAN: "1" };
const TIME = String.raw`\d{4}-\d{2}-\d{2} \d{2}:\d{2} [+-]\d{2}:\d{2}`;

function onTerminal(args: readonly string[], env: Env): Effect.Effect<string, never, CommandLineNeeds> {
  return Effect.map(runCookout({ args, env, stdoutTerminal: true }), ({ stdout }) => stdout);
}

function inEachFormat(args: readonly string[], env: Env): Effect.Effect<Formats, never, CommandLineNeeds> {
  return Effect.all(
    {
      inHarness: runCookout({ args, env: { ...env, ...IN_CLAUDE_CODE }, stdoutTerminal: true }),
      onTerminal: runCookout({ args, env, stdoutTerminal: true }),
      piped: runCookout({ args, env }),
      withJson: runCookout({ args: [...args, "--json"], env, stdoutTerminal: true }),
    },
    ONE_AT_A_TIME,
  );
}

const adminEnv = Effect.map(TestCookout, (cookout) => ({
  COOKOUT_TOKEN: cookout.adminSession,
  COOKOUT_URL: cookout.url,
}));

it.effect("a list prints as a table in a terminal, a header and then one row per item with its ID", () =>
  Effect.gen(function* listAsTable() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ description: "Where shapes are drawn", name: "shapes-table" }));
    const env = yield* adminEnv;
    const shown = yield* onTerminal(["channel", "list"], env);

    expect(shown).toMatch(/^CHANNEL\s+DESCRIPTION\n/u);
    expect(shown).toMatch(/^#shapes-table\s+Where shapes are drawn$/mu);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("one thing prints its main fields as label: value lines in a terminal", () =>
  Effect.gen(function* oneThingAsFields() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ description: "One channel", name: "shapes-fields" }));
    const env = yield* adminEnv;
    const shown = yield* onTerminal(["channel", "get", "shapes-fields"], env);

    expect(shown).toMatch(
      new RegExp(`^Channel: {5}#shapes-fields\nDescription: One channel\nCreated: {5}${TIME}$`, "u"),
    );
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a change prints one line in a terminal saying what happened, with the ID", () =>
  Effect.gen(function* changeAsLine() {
    const cookout = yield* TestCookout;
    const env = yield* adminEnv;
    yield* answer(() => cookout.client.createChannel({ name: "shapes-line" }));
    const posted = yield* onTerminal(["message", "post", "shapes-line", "Hello"], env);
    const id = Str.replace(/^Posted msg (?<id>\d+) in .*$/u, "$<id>")(posted);
    const acked = yield* onTerminal(["ack", id], env);
    const followed = yield* onTerminal(["follow", id], env);

    expect([posted, acked, followed]).toStrictEqual([
      `Posted msg ${id} in #shapes-line.`,
      `Read up to msg ${id} in #shapes-line.`,
      `Following thread ${id}.`,
    ]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a thread prints its messages in order in a terminal, each with author, time and text", () =>
  Effect.gen(function* threadInOrder() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ name: "shapes-thread" }));
    const parent = yield* answer(() => cookout.client.createMessage({ channel: "shapes-thread", text: "First" }));
    const { id } = parent.message;
    const reply = yield* answer(() =>
      cookout.client.createMessage({ channel: "shapes-thread", replyTo: id, text: "Second" }),
    );
    const env = yield* adminEnv;
    const shown = yield* onTerminal(["thread", "get", String(id)], env);

    expect(shown).toMatch(
      new RegExp(
        `^#shapes-thread thread ${String(id)}\n\n` +
          `@admin  ${TIME}  \\(msg ${String(id)}\\)\nFirst\n\n` +
          `@admin  ${TIME}  \\(msg ${String(reply.message.id)}\\)\nSecond$`,
        "u",
      ),
    );
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("an empty result says so in words in a terminal", () =>
  Effect.gen(function* emptyInWords() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ name: "shapes-empty" }));
    const env = yield* adminEnv;
    const shown = yield* onTerminal(["message", "list", "shapes-empty"], env);

    expect(shown).toBe("No messages.");
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("piped, in a harness or with --json, a result prints the same JSON, with local times, byte for byte", () =>
  Effect.gen(function* sameJson() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ description: "Kept as JSON", name: "shapes-json" }));
    const got = yield* answer(() => cookout.client.getChannel("shapes-json"));
    const env = yield* adminEnv;
    const {
      inHarness,
      onTerminal: shown,
      piped,
      withJson,
    } = yield* inEachFormat(["channel", "get", "shapes-json"], env);
    const before = yield* Effect.orDie(toPretty(asPrinted(got)));

    expect(piped.stdout).toBe(before);
    expect([inHarness.stdout, withJson.stdout]).toStrictEqual([piped.stdout, piped.stdout]);
    expect(shown.stdout).not.toBe(piped.stdout);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
