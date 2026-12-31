import { Effect, Option } from "effect";
import { TestCookout, answer, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { request } from "../../../http/client.ts";

const OK = 200;
const PARTIAL = 206;
const UNSATISFIABLE = 416;
const TEXT = "0123456789";

interface Answered {
  readonly headers: Readonly<Record<string, string | null>>;
  readonly json: unknown;
  readonly status: number;
  readonly text: string;
}

function ranged(range: string | null): Effect.Effect<Answered, never, TestCookout> {
  return Effect.gen(function* askRange() {
    const cookout = yield* TestCookout;
    const ann = yield* cookout.createIdentity("ann", { kind: "human" });
    yield* answer(() => ann.client.createChannel({ name: "grill" }));
    const { message } = yield* answer(() =>
      ann.client.createMessage({
        attachments: [{ bytes: new TextEncoder().encode(TEXT), name: "digits.txt" }],
        channel: "grill",
        text: "digits",
      }),
    );
    const [attachment] = message.attachments ?? [];
    const { id } = Option.getOrThrow(Option.fromNullishOr(attachment));
    const asking = Option.match(Option.fromNullOr(range), {
      onNone: () => ({}),
      onSome: (asked) => ({ range: asked }),
    });
    const { headers, json, status, text } = yield* answer(() =>
      request({
        baseUrl: cookout.url,
        headers: { authorization: `Bearer ${ann.token}`, ...asking },
        method: "GET",
        params: { id },
        path: "/v1/assets/:id",
      }),
    );
    return {
      headers: {
        "accept-ranges": headers.get("accept-ranges"),
        "content-length": headers.get("content-length"),
        "content-range": headers.get("content-range"),
        "x-content-type-options": headers.get("x-content-type-options"),
      },
      json,
      status,
      text,
    };
  });
}

it.effect.each([
  ["bytes=0-1", "01", "bytes 0-1/10"],
  ["bytes=3-3", "3", "bytes 3-3/10"],
  ["bytes=4-", "456789", "bytes 4-9/10"],
  ["bytes=0-", TEXT, "bytes 0-9/10"],
  ["bytes=8-99", "89", "bytes 8-9/10"],
  ["bytes=-3", "789", "bytes 7-9/10"],
  ["bytes=-99", TEXT, "bytes 0-9/10"],
  ["Bytes=2-4", "234", "bytes 2-4/10"],
] as const)("a download asked for %s answers 206 with just those bytes", ([range, text, contentRange]) =>
  Effect.gen(function* partOfIt() {
    const { headers, status, text: read } = yield* ranged(range);

    expect({ headers, status, text: read }).toStrictEqual({
      headers: {
        "accept-ranges": "bytes",
        "content-length": String(text.length),
        "content-range": contentRange,
        "x-content-type-options": "nosniff",
      },
      status: PARTIAL,
      text,
    });
  }).pipe(Effect.provide(testCookout())),
);

it.effect.each(["bytes=10-", "bytes=10-20", "bytes=-0"])(
  "a download asked for %s, which holds none of its bytes, answers 416 with its size",
  (range) =>
    Effect.gen(function* outsideIt() {
      const { headers, json, status } = yield* ranged(range);

      expect([status, headers["content-range"], headers["accept-ranges"]]).toStrictEqual([
        UNSATISFIABLE,
        "bytes */10",
        "bytes",
      ]);
      expect(json).toStrictEqual({
        error: {
          code: "range_not_satisfiable",
          message: "The attachment has no bytes in that range: it holds 10.",
        },
      });
    }).pipe(Effect.provide(testCookout())),
);

it.effect.each([null, "bytes=0-1,4-5", "bytes=5-2", "bytes=-", "bytes=a-b", "items=0-1"])(
  "a download asked for the range %s answers 200 with the whole file",
  (range) =>
    Effect.gen(function* wholeOfIt() {
      const { headers, status, text } = yield* ranged(range);

      expect([status, text]).toStrictEqual([OK, TEXT]);
      expect(headers).toMatchObject({ "accept-ranges": "bytes", "content-length": "10", "content-range": null });
    }).pipe(Effect.provide(testCookout())),
);
