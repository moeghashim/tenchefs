import { Array as Arr, Effect, Option } from "effect";
import type { AttachmentId, Message, NewAttachment } from "../../index.ts";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import type { TestCookoutService, TestIdentity } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { TestClock } from "effect/testing";

const NOT_FOUND = 404;
const FORBIDDEN = 403;
const CONFLICT = 409;
const FILL = 7;
const SIZE = 12;
const file: NewAttachment = { bytes: new Uint8Array(SIZE).fill(FILL), name: "plan.bin" };
const ONE_CALL = 1;
const SIX_CALLS = 6;
const UNAVAILABLE = 503;
const STEPS = 12;
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const schema = { properties: { branch: { type: "string" } }, required: ["branch"], type: "object" };

interface Grill {
  readonly cookout: TestCookoutService;
  readonly bob: TestIdentity;
  readonly mention: Message;
  readonly photo: AttachmentId;
}

interface Seen {
  readonly inbox: readonly string[];
  readonly [surface: string]: unknown;
}

const grill: Effect.Effect<Grill, never, TestCookout> = Effect.gen(function* fillGrill() {
  const cookout = yield* TestCookout;
  const bob = yield* cookout.createIdentity("bob", { kind: "human" });
  yield* answer(() => cookout.client.createChannel({ description: "Grill it", name: "grill" }));
  yield* answer(() => bob.client.subscribe("grill"));
  const { message: mention } = yield* answer(() =>
    cookout.client.createMessage({ attachments: [file], channel: "grill", text: "@bob look at the grill" }),
  );
  yield* answer(() => bob.client.createMessage({ channel: "grill", replyTo: mention.id, text: "on it" }));
  yield* answer(() => cookout.client.createMessage({ channel: "grill", replyTo: mention.id, text: "@bob thanks" }));
  const photo = Option.getOrThrow(Arr.head(mention.attachments ?? [])).id;
  return { bob, cookout, mention, photo };
});

function seenBy({ bob, mention, photo }: Grill): Effect.Effect<Seen> {
  return Effect.all(
    {
      attachment: answer(() => bob.client.getAttachment(photo)),
      channels: answer(bob.client.listChannels),
      inbox: Effect.map(answer(bob.client.inbox), ({ items }) => Arr.map(items, ({ message }) => message.text)),
      messages: answer(() => bob.client.listMessages("grill")),
      openThreads: answer(() => bob.client.listOpenThreads({ all: true })),
      search: Effect.map(
        answer(() => bob.client.search({ query: "grill" })),
        ({ results }) => Arr.map(results, ({ message }) => message.text),
      ),
      subscribed: answer(bob.client.listSubscribedChannels),
      thread: answer(() => bob.client.getThread(mention.id)),
    },
    ONE_AT_A_TIME,
  );
}

it.effect("an admin deletes a channel, and it and everything in it are hidden from every surface", () =>
  Effect.gen(function* deleteChannel() {
    const filled = yield* grill;
    const { bob, cookout, mention, photo } = filled;
    const deleted = yield* answer(() => cookout.client.deleteChannel("grill"));
    const after = yield* Effect.all(
      {
        attachment: refusal(() => bob.client.getAttachment(photo)),
        channel: refusal(() => bob.client.getChannel("grill")),
        channels: answer(bob.client.listChannels),
        inbox: answer(bob.client.inbox),
        messages: refusal(() => bob.client.listMessages("grill")),
        openThreads: answer(() => bob.client.listOpenThreads({ all: true })),
        post: refusal(() => bob.client.createMessage({ channel: "grill", text: "anyone?" })),
        reply: refusal(() => bob.client.createMessage({ channel: "grill", replyTo: mention.id, text: "still?" })),
        search: answer(() => bob.client.search({ query: "grill" })),
        subscribe: refusal(() => bob.client.subscribe("grill")),
        subscribed: answer(bob.client.listSubscribedChannels),
        thread: refusal(() => bob.client.getThread(mention.id)),
      },
      ONE_AT_A_TIME,
    );
    const notFound = { code: "channel_not_found", status: NOT_FOUND };

    expect(deleted).toMatchObject({ channel: { description: "Grill it", name: "grill" } });
    expect(after).toMatchObject({
      attachment: { status: NOT_FOUND },
      channel: notFound,
      channels: { channels: [] },
      inbox: { items: [] },
      messages: notFound,
      openThreads: { threads: [] },
      post: notFound,
      reply: { status: NOT_FOUND },
      search: { results: [] },
      subscribe: notFound,
      subscribed: { channels: [] },
      thread: { status: NOT_FOUND },
    });
  }).pipe(Effect.provide(testCookout())),
);

it.effect(
  "a deleted channel's name stays taken: creating it is 409 channel_exists, saying an admin can restore it",
  () =>
    Effect.gen(function* createAgain() {
      const { bob, cookout } = yield* grill;
      yield* answer(() => cookout.client.deleteChannel("grill"));
      const refused = yield* refusal(() => bob.client.createChannel({ name: "grill" }));

      expect(refused).toMatchObject({ code: "channel_exists", status: CONFLICT });
      expect(refused.message).toContain("cookout channel restore grill");
    }).pipe(Effect.provide(testCookout())),
);

it.effect("an admin restores a deleted channel with its threads, replies, mentions and attachments, as it was", () =>
  Effect.gen(function* restoreChannel() {
    const filled = yield* grill;
    const before = yield* seenBy(filled);
    yield* answer(() => filled.cookout.client.deleteChannel("grill"));
    const restored = yield* answer(() => filled.cookout.client.restoreChannel("grill"));
    const after = yield* seenBy(filled);

    expect(restored).toMatchObject({ channel: { description: "Grill it", name: "grill" } });
    expect(after).toStrictEqual(before);
    expect(after.inbox).toStrictEqual(["@bob look at the grill", "@bob thanks"]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a non-admin can't delete or restore a channel (403 admin_only), and the channel stays as it is", () =>
  Effect.gen(function* nonAdmin() {
    const cookout = yield* TestCookout;
    const agent = yield* cookout.createIdentity("agent");
    yield* answer(() => agent.client.createChannel({ name: "grill" }));
    yield* answer(() => agent.client.createChannel({ name: "gone" }));
    yield* answer(() => cookout.client.deleteChannel("gone"));
    const refused = yield* Effect.all(
      [refusal(() => agent.client.deleteChannel("grill")), refusal(() => agent.client.restoreChannel("gone"))],
      ONE_AT_A_TIME,
    );
    const { channels } = yield* answer(agent.client.listChannels);

    expect(refused).toMatchObject([
      { code: "admin_only", status: FORBIDDEN },
      { code: "admin_only", status: FORBIDDEN },
    ]);
    expect(channels).toMatchObject([{ name: "grill" }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("deleting or restoring a channel that isn't there to is refused with 404 channel_not_found", () =>
  Effect.gen(function* notThere() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ name: "grill" }));
    const refused = yield* Effect.all(
      [
        refusal(() => cookout.client.deleteChannel("nowhere")),
        refusal(() => cookout.client.deleteChannel("Not A Channel")),
        refusal(() => cookout.client.restoreChannel("grill")),
        refusal(() => cookout.client.restoreChannel("nowhere")),
        refusal(() => cookout.client.restoreChannel("Not A Channel")),
      ],
      ONE_AT_A_TIME,
    );
    const notFound = { code: "channel_not_found", status: NOT_FOUND };

    expect(refused).toMatchObject([notFound, notFound, notFound, notFound, notFound]);
  }).pipe(Effect.provide(testCookout())),
);

function calledDeploy(cookout: TestCookoutService): Effect.Effect<void> {
  return Effect.gen(function* callDeploy() {
    yield* answer(() => cookout.client.addCommand({ name: "deploy", schema, url: `${cookout.webhook.url}/deploy` }));
    yield* answer(() => cookout.client.createChannel({ name: "grill" }));
    yield* answer(() => cookout.client.callCommand("deploy", { channel: "grill", data: { branch: "main" } }));
  });
}

it.effect("a pending webhook retry for a call in a deleted channel stops: the handler isn't called again", () =>
  Effect.gen(function* retryStops() {
    const cookout = yield* TestCookout;
    yield* cookout.webhook.failNext(SIX_CALLS, UNAVAILABLE);
    yield* calledDeploy(cookout);
    yield* cookout.webhook.waitForCalls(ONE_CALL);
    yield* answer(() => cookout.client.deleteChannel("grill"));
    const step = Effect.andThen(TestClock.adjust("1 hour"), TestClock.withLive(Effect.sleep("5 millis")));
    yield* Effect.repeat(step, { times: STEPS });
    const calls = yield* cookout.webhook.calls;

    expect(calls).toMatchObject([{ path: "/deploy", status: UNAVAILABLE }]);
  }).pipe(Effect.provide(testCookout({ webhookTimeoutSeconds: 86_400 }))),
);
