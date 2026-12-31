import { Array as Arr, Effect, String as Str } from "effect";
import {
  answer,
  backgroundAgent,
  commandLineServices,
  mention,
  repliesTo,
  testCookout,
  untilEventsNow,
  wokenOnce,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { BackgroundAgent } from "../../../testing/server.ts";
import type { MessageId } from "../../../messages/index.ts";
import { TestClock } from "effect/testing";

const BRIGID = "brigid";
const TWO = 2;

function refusedMention({ claude, on }: BackgroundAgent): Effect.Effect<MessageId> {
  return Effect.gen(function* mentionWhileStuck() {
    yield* Effect.forEach(["deaf", "unresumable"] as const, claude.mark, { concurrency: 1, discard: true });
    yield* claude.until("deaf");
    return yield* mention({ ada: on.ada, text: "@brigid are you stuck?" });
  });
}

it.effect("a stuck session whose wake command has no --resume isn't replaced: it stays Unreachable, saying why", () =>
  Effect.gen(function* nothingToStartFrom() {
    const command = Arr.map(Str.replace("--resume", "-r"));
    const live = yield* backgroundAgent({ command: (claude) => command(claude.command) });
    const id = yield* Effect.andThen(wokenOnce(live), refusedMention(live));
    yield* untilEventsNow({ live, type: "live-retry" });
    yield* TestClock.adjust("60 seconds");
    yield* untilEventsNow({ count: TWO, live, type: "exit" });
    const { presence } = yield* answer(() => live.on.ada.client.presence());
    const [first = ""] = yield* repliesTo({ ada: live.on.ada, id });

    expect(first).toContain("my wake command has no --resume to start a new one from");
    expect(Arr.filter(presence, ({ identity }) => identity === BRIGID)).toMatchObject([{ online: false }]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
