import { TestCookout, answer, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { createTestAgent } from "../../../testing/index.ts";

const bobWithNews = Effect.gen(function* bobWithNews() {
  const cookout = yield* TestCookout;
  const [ann, bob] = yield* Effect.all([cookout.createIdentity("ann"), cookout.createIdentity("bob")], {
    concurrency: 1,
  });
  yield* answer(() => ann.client.createChannel({ name: "grill" }));
  const { message: mine } = yield* answer(() => bob.client.createMessage({ channel: "grill", text: "Ship it?" }));
  const { message: theirs } = yield* answer(() => ann.client.createMessage({ channel: "grill", text: "Lunch?" }));
  const { message: yes } = yield* answer(() =>
    bob.client.createMessage({ channel: "grill", replyTo: theirs.id, text: "Yes" }),
  );
  yield* answer(() => ann.client.createMessage({ channel: "grill", replyTo: theirs.id, seen: yes.id, text: "Noon" }));
  const steps: readonly (() => Promise<unknown>)[] = [
    () => ann.client.createMessage({ channel: "grill", replyTo: mine.id, text: "Soon" }),
    () => ann.client.createMessage({ channel: "grill", replyTo: mine.id, text: "@bob today?" }),
    () => ann.client.createMessage({ channel: "grill", text: "@bob look" }),
    () => ann.client.react(mine.id, "thumbs_up"),
    () => bob.client.closeThread(mine.id),
  ];
  yield* Effect.forEach(steps, (step) => answer(step), { concurrency: 1 });
  return bob;
});

it.effect(
  "the inbox summary counts each unread message once, for you or activity, and by each of its reasons, closed threads too",
  () =>
    Effect.gen(function* summary() {
      const bob = yield* bobWithNews;
      const [inbox, counted] = yield* Effect.all(
        [answer(() => bob.client.inbox()), answer(() => bob.client.inboxSummary())],
        { concurrency: 1 },
      );

      expect({ counted, items: inbox.items.length }).toStrictEqual({
        counted: {
          activity: 1,
          agentJoinRequests: 0,
          alerts: 0,
          deactivatedQuietAgents: 0,
          deactivationOffers: 0,
          forYou: 4,
          items: {
            byReason: { "followed-thread": 3, mention: 2, reaction: 1, "subscribed-channel": 0 },
            total: 5,
          },
          nudges: 0,
        },
        items: 5,
      });
    }).pipe(Effect.provide(testCookout())),
);

it.effect("a pending Agent join request counts in the summary's forYou and agentJoinRequests", () =>
  Effect.gen(function* joinRequestCounted() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", { kind: "human" });
    yield* answer(() => createTestAgent({ broughtIn: true, by: ada.client, displayName: "Worker", name: "worker" }));
    yield* answer(() => cookout.clientFor().startAgentJoin({ as: "worker", host: "build-box" }));
    const counted = yield* answer(() => ada.client.inboxSummary());

    expect(counted).toMatchObject({ activity: 0, agentJoinRequests: 1, forYou: 1, items: { total: 0 } });
  }).pipe(Effect.provide(testCookout())),
);
