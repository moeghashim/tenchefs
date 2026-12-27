import { Effect, Schema } from "effect";
import type { ThreadSummary, ThreadSummaryResponse } from "../../client.ts";
import { HttpServerResponse } from "effect/http";
import { Messages } from "./service.ts";
import type { Route } from "../../../http/server.ts";
import { TopLevelMessageSchema } from "./wire.ts";
import { matchesWire } from "../../../http/index.ts";
import { threadIdOf } from "./refusals.ts";
import { threadSummaryPath } from "../../client.ts";

const DIGITS = /^\d+$/u;

const { channel, closedAt, id, text, title } = TopLevelMessageSchema.fields;

const ThreadSummarySchema = matchesWire<ThreadSummary>()(Schema.Struct({ channel, closedAt, id, text, title }));

const ThreadSummaryResponseSchema = matchesWire<ThreadSummaryResponse>()(
  Schema.Struct({ thread: ThreadSummarySchema }),
);

const threadSummaryRoute: Route<Messages> = {
  handle: (params) =>
    Effect.gen(function* getThreadSummaryRoute() {
      const asked = yield* threadIdOf(String(params["id"]));
      const messages = yield* Messages;
      const summary = yield* messages.threadSummary(asked);
      return yield* HttpServerResponse.schemaJson(ThreadSummaryResponseSchema)(summary);
    }),
  method: "GET",
  path: threadSummaryPath,
  segments: { id: (segment) => DIGITS.test(segment) },
};

export const threadSummaryRoutes: readonly Route<Messages>[] = [threadSummaryRoute];

export { ThreadSummaryResponseSchema };
