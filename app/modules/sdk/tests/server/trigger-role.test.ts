import { AGENT, ONCE, PUBLIC_URL, TOKEN, URL_OF, board } from "./trigger-board.ts";
import { answer, testCookout, triggerToken } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";

const ROLE = "triagers";

it.effect("an agent a role reaches has its trigger URL called with the message", () =>
  Effect.gen(function* callThroughRole() {
    const on = yield* board;
    yield* answer(() => on.cookout.client.createRole({ name: ROLE }));
    yield* answer(() => on.cookout.client.addRoleMember(ROLE, AGENT));
    const { message } = yield* answer(() => on.matt.client.createMessage({ channel: "grill", text: `@${ROLE} look` }));
    const calls = yield* on.cookout.triggers.waitForCalls(ONCE);

    expect(calls).toStrictEqual([
      {
        headers: [],
        text: `${PUBLIC_URL}/#/channels/grill/threads/${message.id}/messages/${message.id}\n\n@${ROLE} look`,
        token: triggerToken(TOKEN),
        url: URL_OF,
      },
    ]);
  }).pipe(Effect.provide(testCookout({ publicUrl: PUBLIC_URL, triggers: "scripted" }))),
);
