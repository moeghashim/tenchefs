import type { CommandLineNeeds, CuttableLink, TestIdentity, Watched } from "../../../testing/server.ts";
import type { Message, MessageId } from "../../../messages/index.ts";
import {
  TestCookout,
  answer,
  asPrinted,
  commandLineServices,
  cuttableLink,
  freshStateFolder,
  runCookout,
  testCookout,
  watchCookout,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import type { Scope } from "effect";
import { StdoutTerminal } from "../../server.ts";
import { TestClock } from "effect/testing";
import { createTestAgent } from "../../../testing/index.ts";

type Env = Readonly<Record<string, string>>;

interface Board {
  readonly admin: TestIdentity["client"];
  readonly env: Env;
  readonly link: CuttableLink;
  readonly person: TestIdentity;
}

const THREE_LINES = 3;
const FOUR_LINES = 4;
const FIVE_LINES = 5;
const SECOND_CONNECT = 2;
const EXIT_REFUSED = 1;
const IN_CLAUDE_CODE = { CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: "session-1221", COOKOUT_ALLOW_HUMAN: "1" };

const passTime = Effect.forever(Effect.andThen(TestClock.adjust("5 seconds"), Effect.yieldNow));

const aBoard: Effect.Effect<Board, never, CommandLineNeeds | TestCookout | Scope.Scope> = Effect.gen(
  function* personAndALink() {
    const cookout = yield* TestCookout;
    const link = yield* cuttableLink(cookout.url);
    const person = yield* cookout.createIdentity("ann", { kind: "human" });
    const folder = yield* freshStateFolder;
    yield* answer(() => cookout.client.createChannel({ name: "grill" }));
    const env = { COOKOUT_STATE_DIR: folder, COOKOUT_TOKEN: person.token, COOKOUT_URL: link.url };
    return { admin: cookout.client, env, link, person };
  },
);

function post(board: Board, text: string): Effect.Effect<Message> {
  return Effect.map(
    answer(() => board.admin.createMessage({ channel: "grill", text })),
    ({ message }) => message,
  );
}

interface Case {
  readonly args: readonly string[];
  readonly env: Env;
}

interface WatchAll<During> {
  readonly args: readonly string[];
  readonly env?: Env;
  readonly lines: number;
  readonly whileWatching: (board: Board) => Effect.Effect<During>;
}

function watchAll<During>({
  args,
  env = {},
  lines,
  whileWatching,
}: WatchAll<During>): Effect.Effect<Watched<During>, never, CommandLineNeeds | Scope.Scope> {
  return Effect.gen(function* watchAsAnn() {
    const board = yield* aBoard;
    return yield* watchCookout({
      args,
      env: { ...board.env, ...env },
      lines,
      whileWatching: whileWatching(board),
    });
  }).pipe(Effect.provide(testCookout()));
}

function postOne(board: Board): Effect.Effect<Message> {
  return post(board, "the grill is lit");
}

it.effect.each<Case>([
  { args: ["watch", "--all"], env: {} },
  { args: ["watch", "--all", "--json"], env: {} },
  { args: ["watch", "--all"], env: IN_CLAUDE_CODE },
])("cookout $args prints the connected event and then each message on any channel as its JSON line", ({ args, env }) =>
  Effect.gen(function* watchAllJson() {
    const { during: message, stdoutJson } = yield* watchAll({ args, env, lines: THREE_LINES, whileWatching: postOne });

    expect(stdoutJson).toStrictEqual([
      { latestMessageId: null, type: "connected" },
      { presence: { connection: { via: "watch" }, identity: "ann", online: true }, type: "presence" },
      { message: asPrinted(message), type: "message" },
    ]);
  }).pipe(Effect.provide(commandLineServices)),
);

function postMentionAndReact(board: Board): Effect.Effect<Message> {
  return Effect.gen(function* mentionThenReact() {
    const message = yield* post(board, "@ann  the grill\nis lit");
    yield* answer(() => board.person.client.react(message.id, "thumbs_up"));
    return message;
  });
}

it.effect("cookout watch --all in a terminal prints one short text line per event", () =>
  Effect.gen(function* watchAllText() {
    const { during: message, stdoutLines } = yield* watchAll({
      args: ["watch", "--all"],
      lines: FIVE_LINES,
      whileWatching: postMentionAndReact,
    }).pipe(Effect.provideService(StdoutTerminal, true));
    const at = `(msg ${String(message.id)})`;
    const [connected, presence, ...events] = stdoutLines;

    expect([connected, presence]).toStrictEqual([
      "connected, no messages yet: resync what you show",
      'presence {"presence":{"connection":{"via":"watch"},"identity":"ann","online":true}}',
    ]);
    expect(new Set(events)).toStrictEqual(
      new Set([
        `#grill @${message.author.name}: @ann the grill is lit ${at}`,
        `#grill thread:${String(message.id)} @${message.author.name}: @ann the grill is lit ${at}`,
        `reaction {"channel":"grill","messageId":${String(message.id)},"reactions":[{"by":["ann"],"count":1,"reaction":"thumbs_up"}]}`,
      ]),
    );
  }).pipe(Effect.provide(commandLineServices)),
);

function postAcrossADrop(board: Board): Effect.Effect<MessageId> {
  return Effect.gen(function* dropThenReconnect() {
    const before = yield* post(board, "before the drop");
    yield* board.link.relayed("event: message");
    yield* board.link.cut;
    yield* Effect.raceFirst(board.link.relayed("event: connected", SECOND_CONNECT), passTime);
    return before.id;
  });
}

it.effect("cookout watch --all prints the connected event again after it reconnects, so a client resyncs", () =>
  Effect.gen(function* watchAllAcrossADrop() {
    const { during: before, stdoutJson } = yield* watchAll({
      args: ["watch", "--all"],
      lines: FOUR_LINES,
      whileWatching: postAcrossADrop,
    });

    expect(stdoutJson).toMatchObject([
      { latestMessageId: null, type: "connected" },
      { type: "presence" },
      { message: { id: before }, type: "message" },
      { latestMessageId: before, type: "connected" },
    ]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("cookout watch --all is refused with identity_kind for an agent, before it connects", () =>
  Effect.gen(function* agentRefused() {
    const cookout = yield* TestCookout;
    const { token } = yield* answer(() => createTestAgent({ by: cookout.client, name: "grill-bot" }));
    const folder = yield* freshStateFolder;
    const result = yield* runCookout({
      args: ["watch", "--all"],
      env: { COOKOUT_STATE_DIR: folder, COOKOUT_TOKEN: token, COOKOUT_URL: cookout.url },
    });

    expect(result).toMatchObject({
      exitCode: EXIT_REFUSED,
      stderrJson: { error: { code: "identity_kind" } },
      stdout: "",
    });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("cookout watch --all --until-mention is a usage error", () =>
  Effect.gen(function* untilMentionRefused() {
    const cookout = yield* TestCookout;
    const person = yield* cookout.createIdentity("ann", { kind: "human" });
    const folder = yield* freshStateFolder;
    const result = yield* runCookout({
      args: ["watch", "--all", "--until-mention"],
      env: { COOKOUT_STATE_DIR: folder, COOKOUT_TOKEN: person.token, COOKOUT_URL: cookout.url },
    });

    expect(result).toMatchObject({ exitCode: EXIT_REFUSED, stderrJson: { error: { code: "usage" } } });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
