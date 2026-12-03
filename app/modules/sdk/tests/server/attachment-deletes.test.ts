import { Array as Arr, Effect } from "effect";
import type { Attachment, NewAttachment } from "../../index.ts";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import type { TestCookoutService, TestIdentity } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const NOT_FOUND = 404;
const FILL = 7;
const SIZE = 12;
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const gone = { code: "attachment_not_found", status: NOT_FOUND };

function file(name: string): NewAttachment {
  return { bytes: new Uint8Array(SIZE).fill(FILL), name };
}

interface Posted {
  readonly ann: TestIdentity;
  readonly ids: readonly Attachment["id"][];
}

function postedInGrill(cookout: TestCookoutService): Effect.Effect<Posted> {
  return Effect.gen(function* postInGrill() {
    const ann = yield* cookout.createIdentity("ann");
    yield* answer(() => ann.client.createChannel({ name: "grill" }));
    const { message } = yield* answer(() =>
      ann.client.createMessage({ attachments: [file("a.bin"), file("b.bin")], channel: "grill", text: "files" }),
    );
    const reply = yield* answer(() =>
      ann.client.createMessage({ attachments: [file("c.bin")], channel: "grill", replyTo: message.id, text: "more" }),
    );
    const attachments = [...(message.attachments ?? []), ...(reply.message.attachments ?? [])];
    return { ann, ids: Arr.map(attachments, ({ id }) => id) };
  });
}

function postedInLounge(ann: TestIdentity): Effect.Effect<readonly Attachment["id"][]> {
  return Effect.gen(function* postInLounge() {
    yield* answer(() => ann.client.createChannel({ name: "lounge" }));
    const { message } = yield* answer(() =>
      ann.client.createMessage({ attachments: [file("kept.bin")], channel: "lounge", text: "kept" }),
    );
    return Arr.map(message.attachments ?? [], ({ id }) => id);
  });
}

it.effect(
  "deleting a channel keeps its attachments' bytes but serves none (404), and a restore serves them again",
  () =>
    Effect.gen(function* channelDeleteKeepsBytes() {
      const cookout = yield* TestCookout;
      const { ann, ids } = yield* postedInGrill(cookout);
      const keptIds = yield* postedInLounge(ann);
      yield* answer(() => cookout.client.deleteChannel("grill"));
      const served = yield* Effect.forEach(ids, (id) => refusal(() => ann.client.getAttachment(id)), ONE_AT_A_TIME);
      const held = yield* cookout.heldAssets([...ids, ...keptIds]);
      const restored = yield* Effect.andThen(
        answer(() => cookout.client.restoreChannel("grill")),
        Effect.forEach(ids, (id) => answer(() => ann.client.getAttachment(id)), ONE_AT_A_TIME),
      );

      expect({ held, restored: restored.length, served }).toMatchObject({
        held: [...ids, ...keptIds],
        restored: ids.length,
        served: [gone, gone, gone],
      });
    }).pipe(Effect.provide(testCookout({ storage: "sqlite" }))),
);
