import type { CliResult, CommandLineNeeds } from "../../../testing/server.ts";
import { Effect, pipe } from "effect";
import {
  TestCookout,
  answer,
  asPrinted,
  commandLineServices,
  freshStateFolder,
  runCookout,
  testCookout,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const ONE_AT_A_TIME = { concurrency: 1 } as const;
const PAGE_OF_ONE = 1;
const EXIT_FAILURE = 1;

const annRepliesToTheOlder = Effect.gen(function* annPosts() {
  const cookout = yield* TestCookout;
  const ann = yield* cookout.createIdentity("ann");
  const folder = yield* freshStateFolder;
  yield* answer(() => ann.client.createChannel({ name: "grill" }));
  const { message: older } = yield* answer(() => ann.client.createMessage({ channel: "grill", text: "older" }));
  yield* answer(() => ann.client.createMessage({ channel: "grill", text: "newer" }));
  yield* answer(() => ann.client.createMessage({ channel: "grill", replyTo: older.id, text: "bump" }));
  const env: Readonly<Record<string, string>> = {
    COOKOUT_STATE_DIR: folder,
    COOKOUT_TOKEN: ann.token,
    COOKOUT_URL: cookout.url,
  };
  return { ann, env };
});

function runAll(
  env: Readonly<Record<string, string>>,
  commandLines: readonly (readonly string[])[],
): Effect.Effect<readonly CliResult[], never, CommandLineNeeds> {
  return pipe(
    commandLines,
    Effect.forEach((args) => runCookout({ args, env }), ONE_AT_A_TIME),
  );
}

it.effect("cookout message list lists a channel's threads by recent activity, and pages with --cursor", () =>
  Effect.gen(function* listByActivity() {
    const { ann, env } = yield* annRepliesToTheOlder;
    const all = yield* answer(() => ann.client.listMessages("grill"));
    const first = yield* answer(() => ann.client.listMessages("grill", { limit: PAGE_OF_ONE }));
    const rest = yield* answer(() => ann.client.listMessages("grill", { cursor: String(first.cursor) }));
    const results = yield* runAll(env, [
      ["message", "list", "grill"],
      ["message", "list", "grill", "--limit", String(PAGE_OF_ONE)],
      ["message", "list", "grill", "--cursor", String(first.cursor)],
    ]);

    expect(results).toMatchObject([
      { exitCode: 0, stdoutJson: asPrinted(all) },
      { exitCode: 0, stdoutJson: asPrinted(first) },
      { exitCode: 0, stdoutJson: asPrinted(rest) },
    ]);
    expect([all, first, rest]).toMatchObject([
      { messages: [{ text: "newer" }, { text: "older" }] },
      { messages: [{ text: "older" }] },
      { messages: [{ text: "newer" }] },
    ]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("cookout message list takes no --sort or --before", () =>
  Effect.gen(function* noSort() {
    const { env } = yield* annRepliesToTheOlder;
    const results = yield* runAll(env, [
      ["message", "list", "grill", "--sort", "active"],
      ["message", "list", "grill", "--before", "2"],
    ]);

    expect(results).toMatchObject([{ exitCode: EXIT_FAILURE }, { exitCode: EXIT_FAILURE }]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
