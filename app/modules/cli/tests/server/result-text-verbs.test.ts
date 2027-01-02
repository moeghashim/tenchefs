import { Array as Arr, Effect, Layer } from "effect";
import type { CommandLineNeeds, TestIdentity } from "../../../testing/server.ts";
import { TestCookout, answer, commandLineServices, runCookout, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

type Env = Readonly<Record<string, string>>;

interface Thread {
  readonly ada: TestIdentity;
  readonly env: Env;
  readonly parent: string;
}

interface Mentioned {
  readonly env: Env;
  readonly first: string;
  readonly reply: string;
  readonly second: string;
}

const ONE_AT_A_TIME = { concurrency: 1 } as const;
const TIME = String.raw`\d{4}-\d{2}-\d{2} \d{2}:\d{2} [+-]\d{2}:\d{2}`;

const services = Layer.merge(testCookout(), commandLineServices);

function inOrder(
  env: Env,
  commands: readonly (readonly string[])[],
): Effect.Effect<readonly string[], never, CommandLineNeeds> {
  return Effect.forEach(
    commands,
    (args) => Effect.map(runCookout({ args, env, stdoutTerminal: true }), ({ stdout }) => stdout),
    ONE_AT_A_TIME,
  );
}

function adaStartsAThread(channel: string): Effect.Effect<Thread, never, TestCookout> {
  return Effect.gen(function* startThread() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", { kind: "human" });
    yield* answer(() => cookout.client.createChannel({ name: channel }));
    const parent = yield* answer(() => ada.client.createMessage({ channel, text: "Plan the\nshapes" }));
    return { ada, env: { COOKOUT_TOKEN: ada.token, COOKOUT_URL: cookout.url }, parent: String(parent.message.id) };
  });
}

const bobMentioned: Effect.Effect<Mentioned, never, TestCookout> = Effect.gen(function* mentionBob() {
  const { ada, parent: id } = yield* adaStartsAThread("verbs-inbox");
  const cookout = yield* TestCookout;
  const bob = yield* cookout.createIdentity("bob", { kind: "human" });
  const second = yield* answer(() => ada.client.createMessage({ channel: "verbs-inbox", text: "Again @bob" }));
  const reply = yield* answer(() =>
    ada.client.createMessage({ channel: "verbs-inbox", replyTo: Number(id), text: "Re @bob" }),
  );
  return {
    env: { COOKOUT_TOKEN: bob.token, COOKOUT_URL: cookout.url },
    first: id,
    reply: String(reply.message.id),
    second: String(second.message.id),
  };
});

it.effect("whoami prints a person's or an agent's fields in a terminal, naming its kind", () =>
  Effect.gen(function* whoamiFields() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", { kind: "human" });
    const scout = yield* cookout.createIdentity("ada/scout", { owner: "ada" });
    const shown = yield* Effect.forEach(
      [cookout.adminSession, ada.token, scout.token],
      (token) => inOrder({ COOKOUT_TOKEN: token, COOKOUT_URL: cookout.url }, [["whoami"]]),
      ONE_AT_A_TIME,
    );

    expect(shown).toStrictEqual([
      [expect.stringMatching(/^Name: {7}@admin\n(?:.*\n)*Kind: {7}human, admin\nBoard: {6}http/u)],
      [expect.stringMatching(/^Kind: {7}human$/mu)],
      [expect.stringMatching(/^Kind: {7}agent, owned by ada$/mu)],
    ]);
  }).pipe(Effect.provide(services)),
);

it.effect("a reply, a title and a cleared title each print one line in a terminal", () =>
  Effect.gen(function* replyAndTitle() {
    const { env, parent: id } = yield* adaStartsAThread("verbs-title");
    const shown = yield* inOrder(env, [
      ["message", "post", "verbs-title", "On it @nobody", "--reply-to", id],
      ["thread", "title", id, "Shapes"],
      ["thread", "title", id, "--clear"],
    ]);

    expect(shown).toStrictEqual([
      expect.stringMatching(
        new RegExp(`^Replied in thread ${id} of #verbs-title \\(msg \\d+\\)\\. No identity is called @nobody\\.$`, "u"),
      ),
      `Thread ${id} is titled: Shapes`,
      `Thread ${id} has no title now.`,
    ]);
  }).pipe(Effect.provide(services)),
);

it.effect("thread list, close, get and reopen print in a terminal, and a closed thread says who closed it", () =>
  Effect.gen(function* closeAndReopen() {
    const { env, parent: id } = yield* adaStartsAThread("verbs-close");
    const shown = yield* inOrder(env, [
      ["thread", "list"],
      ["thread", "close", id],
      ["thread", "get", id],
      ["thread", "reopen", id],
    ]);

    expect(shown).toStrictEqual([
      expect.stringMatching(
        new RegExp(`^THREAD +CHANNEL +LAST ACTIVITY +TEXT\n${id} +#verbs-close +${TIME} +Plan the shapes$`, "u"),
      ),
      `Closed thread ${id} in #verbs-close.`,
      expect.stringMatching(new RegExp(`^#verbs-close thread ${id}, closed by @ada\n\n@ada  ${TIME}`, "u")),
      `Reopened thread ${id} in #verbs-close.`,
    ]);
  }).pipe(Effect.provide(services)),
);

it.effect("a page of messages says how to get more, search lists matches, and delete prints the message", () =>
  Effect.gen(function* listSearchDelete() {
    const { ada, env, parent: id } = yield* adaStartsAThread("verbs-list");
    yield* answer(() => ada.client.createMessage({ channel: "verbs-list", text: "Another plan" }));
    const shown = yield* inOrder(env, [
      ["message", "list", "verbs-list", "--limit", "1"],
      ["search", "shapes"],
      ["search", "zebra"],
      ["message", "delete", id],
    ]);

    expect(shown).toStrictEqual([
      expect.stringMatching(/^ID +AUTHOR +REPLIES +TEXT\n\d+ +@ada +0 +\S.*\nMore: --cursor \S+$/u),
      expect.stringMatching(new RegExp(`^ID +CHANNEL +AUTHOR +TEXT\n${id} +#verbs-list +@ada +Plan the shapes$`, "u")),
      "No messages match.",
      expect.stringMatching(new RegExp(`^Deleted msg ${id}:\n@ada  ${TIME}  \\(msg ${id}\\)\nPlan the\nshapes$`, "u")),
    ]);
  }).pipe(Effect.provide(services)),
);

it.effect("an empty inbox, inbox history or thread list says so in a terminal", () =>
  Effect.gen(function* emptyInbox() {
    const cookout = yield* TestCookout;
    const bob = yield* cookout.createIdentity("bob", { kind: "human" });
    const shown = yield* inOrder({ COOKOUT_TOKEN: bob.token, COOKOUT_URL: cookout.url }, [
      ["inbox"],
      ["inbox", "--history"],
      ["thread", "list"],
    ]);

    expect(shown).toStrictEqual(["Nothing unread.", "Nothing in the inbox history.", "No open threads."]);
  }).pipe(Effect.provide(services)),
);

it.effect("inbox lists its items in a terminal, and ack and unread say where the read position is", () =>
  Effect.gen(function* inboxAndAck() {
    const { env, first, reply, second } = yield* bobMentioned;
    const shown = yield* inOrder(env, [
      ["inbox"],
      ["inbox", "--history", "--limit", "1"],
      ["ack", reply],
      ["ack", second],
      ["unread", second],
      ["unread", first],
    ]);

    expect(shown).toStrictEqual([
      expect.stringMatching(new RegExp(`^#verbs-inbox thread:${second} @ada: Again @bob \\(msg ${second}\\)$`, "mu")),
      expect.stringMatching(/\nMore: --history --before \d+$/u),
      `Read up to msg ${reply} in thread ${first} of #verbs-inbox.`,
      `Read up to msg ${second} in #verbs-inbox.`,
      `Read up to msg ${first} in #verbs-inbox now.`,
      "Nothing in #verbs-inbox is read now.",
    ]);
  }).pipe(Effect.provide(services)),
);

it.effect("inbox --summary prints one Label: count line per count in a terminal", () =>
  Effect.gen(function* inboxSummary() {
    const { env } = yield* bobMentioned;
    const [shown] = yield* inOrder(env, [["inbox", "--summary"]]);

    expect(shown).toStrictEqual(
      Arr.join(
        [
          "For you:                  2",
          "Activity:                 0",
          "Items:                    2",
          "Mentions:                 2",
          "Followed threads:         1",
          "Reactions:                0",
          "Subscribed channels:      0",
          "Nudges:                   0",
          "Alerts:                   0",
          "Deactivation offers:      0",
          "Deactivated quiet agents: 0",
          "Agent join requests:      0",
        ],
        "\n",
      ),
    );
  }).pipe(Effect.provide(services)),
);

it.effect("react, follow and subscribe and their undoing each print one line in a terminal", () =>
  Effect.gen(function* reactFollowSubscribe() {
    const { env, first } = yield* bobMentioned;
    const shown = yield* inOrder(env, [
      ["react", first, "up"],
      ["unreact", first, "up"],
      ["follow", first],
      ["unfollow", first],
      ["subscribe", "verbs-inbox"],
      ["unsubscribe", "verbs-inbox"],
    ]);

    expect(shown).toStrictEqual([
      `Msg ${first}: 👍 1`,
      `Msg ${first} has no reactions.`,
      `Following thread ${first}.`,
      `Not following thread ${first}.`,
      "Subscribed to #verbs-inbox.",
      "Not subscribed to #verbs-inbox.",
    ]);
  }).pipe(Effect.provide(services)),
);

it.effect("the channel verbs print one line each in a terminal, with the description when there is one", () =>
  Effect.gen(function* channelVerbs() {
    const cookout = yield* TestCookout;
    const shown = yield* inOrder({ COOKOUT_TOKEN: cookout.adminSession, COOKOUT_URL: cookout.url }, [
      ["channel", "create", "verbs-channel"],
      ["channel", "update", "verbs-channel", "--description", "Shapes"],
      ["channel", "delete", "verbs-channel"],
      ["channel", "restore", "verbs-channel"],
    ]);

    expect(shown).toStrictEqual([
      "Created #verbs-channel.",
      "Updated #verbs-channel: Shapes",
      "Deleted #verbs-channel: Shapes",
      "Restored #verbs-channel: Shapes",
    ]);
  }).pipe(Effect.provide(services)),
);
