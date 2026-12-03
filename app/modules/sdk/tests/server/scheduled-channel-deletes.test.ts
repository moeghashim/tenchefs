import type { CookoutClient, ListScheduledMessagesResponse, Message } from "../../index.ts";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";

type Wait = `${number} hours` | `${number} days`;

const NOT_FOUND = 404;
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const DAILY_NINE = { channel: "grill", cron: "0 9 * * *", text: "standup", timeZone: "UTC" } as const;
const settled: Effect.Effect<void> = TestClock.withLive(Effect.sleep("30 millis"));

function quietFor(wait: Wait): Effect.Effect<void> {
  return Effect.andThen(Effect.andThen(settled, TestClock.adjust(wait)), settled);
}

function grillTexts(client: CookoutClient): Effect.Effect<readonly Message[]> {
  return Effect.map(
    answer(() => client.listMessages("grill")),
    ({ messages }) => messages,
  );
}

function seenBy(client: CookoutClient): Effect.Effect<readonly [ListScheduledMessagesResponse, readonly Message[]]> {
  return Effect.all([answer(() => client.listScheduledMessages()), grillTexts(client)], ONE_AT_A_TIME);
}

it.effect("a deleted channel's schedules are hidden and don't fire, and a restore brings them back to run again", () =>
  Effect.gen(function* channelDeleted() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", { kind: "human" });
    yield* answer(() => ada.client.createChannel({ name: "grill" }));
    const { scheduledMessage: made } = yield* answer(() => ada.client.createScheduledMessage(DAILY_NINE));
    yield* answer(() => cookout.client.deleteChannel("grill"));
    const hidden = yield* refusal(() => ada.client.getScheduledMessage(made.id));
    const deleted = yield* Effect.tap(
      answer(() => ada.client.listScheduledMessages()),
      () => quietFor("10 hours"),
    );
    const restored = yield* Effect.andThen(
      answer(() => cookout.client.restoreChannel("grill")),
      seenBy(ada.client),
    );
    const posted = yield* Effect.andThen(quietFor("1 days"), grillTexts(ada.client));

    expect({ deleted, hidden, posted, restored }).toMatchObject({
      deleted: { scheduledMessages: [] },
      hidden: { status: NOT_FOUND },
      posted: [{ scheduledMessage: { id: made.id } }],
      restored: [{ scheduledMessages: [{ id: made.id }] }, []],
    });
  }).pipe(Effect.provide(testCookout())),
);
