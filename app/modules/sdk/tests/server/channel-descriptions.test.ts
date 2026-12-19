import { Effect, String as Str } from "effect";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const BAD_REQUEST = 400;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const OVER_THE_LIMIT = 501;
const TOO_LONG = Str.repeat(OVER_THE_LIMIT)("x");
const ONE_AT_A_TIME = { concurrency: 1 } as const;

it.effect("a channel's creator sets its description and clears it, and every reader sees each change", () =>
  Effect.gen(function* creatorChanges() {
    const cookout = yield* TestCookout;
    const bob = yield* cookout.createIdentity("bob", { kind: "human" });
    yield* answer(() => bob.client.createChannel({ description: "Old news", name: "grill" }));
    const set = yield* answer(() => bob.client.updateChannel("grill", { description: "Burgers on Friday" }));
    const cleared = yield* answer(() => bob.client.updateChannel("grill", { description: null }));
    const { channels } = yield* answer(cookout.client.listChannels);

    expect(set).toMatchObject({ channel: { description: "Burgers on Friday", name: "grill" } });
    expect(cleared.channel).not.toHaveProperty("description");
    expect(channels).toStrictEqual([{ ...cleared.channel, subscribed: false }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("an agent that created a channel can change its description", () =>
  Effect.gen(function* agentCreator() {
    const cookout = yield* TestCookout;
    const agent = yield* cookout.createIdentity("grill-bot");
    yield* answer(() => agent.client.createChannel({ name: "grill" }));
    const updated = yield* answer(() => agent.client.updateChannel("grill", { description: "Agent notes" }));

    expect(updated).toMatchObject({ channel: { description: "Agent notes", name: "grill" } });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("an admin changes the description of a channel someone else created", () =>
  Effect.gen(function* adminChanges() {
    const cookout = yield* TestCookout;
    const bob = yield* cookout.createIdentity("bob", { kind: "human" });
    yield* answer(() => bob.client.createChannel({ description: "Bob's grill", name: "grill" }));
    const updated = yield* answer(() => cookout.client.updateChannel("grill", { description: "Everyone's grill" }));

    expect(updated).toMatchObject({ channel: { description: "Everyone's grill", name: "grill" } });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("anyone but an admin or the creator gets 403 channel_creator_only, and the description stays", () =>
  Effect.gen(function* othersRefused() {
    const cookout = yield* TestCookout;
    const bob = yield* cookout.createIdentity("bob", { kind: "human" });
    const ann = yield* cookout.createIdentity("ann", { kind: "human" });
    const agent = yield* cookout.createIdentity("grill-bot");
    yield* answer(() => bob.client.createChannel({ description: "Bob's grill", name: "grill" }));
    yield* answer(() => cookout.client.createChannel({ name: "admins" }));
    const refused = yield* Effect.all(
      [
        refusal(() => ann.client.updateChannel("grill", { description: "Ann's now" })),
        refusal(() => agent.client.updateChannel("grill", { description: null })),
        refusal(() => bob.client.updateChannel("admins", { description: "Bob's now" })),
      ],
      ONE_AT_A_TIME,
    );
    const { channel } = yield* answer(() => cookout.client.getChannel("grill"));

    expect(refused).toMatchObject([
      { code: "channel_creator_only", status: FORBIDDEN },
      { code: "channel_creator_only", status: FORBIDDEN },
      { code: "channel_creator_only", status: FORBIDDEN },
    ]);
    expect(channel.description).toBe("Bob's grill");
  }).pipe(Effect.provide(testCookout())),
);

it.effect("changing the description of a deleted or unknown channel is 404 channel_not_found", () =>
  Effect.gen(function* missing() {
    const cookout = yield* TestCookout;
    const bob = yield* cookout.createIdentity("bob", { kind: "human" });
    yield* answer(() => bob.client.createChannel({ name: "grill" }));
    yield* answer(() => cookout.client.deleteChannel("grill"));
    const refused = yield* Effect.all(
      [
        refusal(() => bob.client.updateChannel("grill", { description: "back?" })),
        refusal(() => cookout.client.updateChannel("grill", { description: "back?" })),
        refusal(() => cookout.client.updateChannel("nowhere", { description: "here?" })),
        refusal(() => cookout.client.updateChannel("Not A Channel", { description: "here?" })),
      ],
      ONE_AT_A_TIME,
    );

    expect(refused).toMatchObject([
      { code: "channel_not_found", status: NOT_FOUND },
      { code: "channel_not_found", status: NOT_FOUND },
      { code: "channel_not_found", status: NOT_FOUND },
      { code: "channel_not_found", status: NOT_FOUND },
    ]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a description over 500 characters, or empty, is refused as create refuses it, and the old one stays", () =>
  Effect.gen(function* invalid() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ description: "Grill it", name: "grill" }));
    const [tooLong, empty, onCreate] = yield* Effect.all(
      [
        refusal(() => cookout.client.updateChannel("grill", { description: TOO_LONG })),
        refusal(() => cookout.client.updateChannel("grill", { description: "" })),
        refusal(() => cookout.client.createChannel({ description: TOO_LONG, name: "other" })),
      ],
      ONE_AT_A_TIME,
    );
    const { channel } = yield* answer(() => cookout.client.getChannel("grill"));

    expect(tooLong).toMatchObject({ code: onCreate.code, status: BAD_REQUEST });
    expect(empty).toMatchObject({ code: onCreate.code, status: BAD_REQUEST });
    expect(channel.description).toBe("Grill it");
  }).pipe(Effect.provide(testCookout())),
);
