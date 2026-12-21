import type { BoardUpdateResponse, InboxSummaryResponse } from "../../client.ts";
import { Caller, refuseNoReply } from "../../../identities/server.ts";
import { Effect, Schema } from "effect";
import { HttpServerResponse } from "effect/http";
import { Inbox } from "./service.ts";
import type { Route } from "../../../http/server.ts";
import { inboxSummaryOf } from "../../../inbox-counts/index.ts";
import { inboxSummaryPath } from "../../client.ts";
import { matchesWire } from "../../../http/index.ts";

const NO_COUNT = 0;

const CountSchema = Schema.Int.check(Schema.isGreaterThanOrEqualTo(NO_COUNT));

const ByReasonSchema = Schema.Struct({
  "followed-thread": CountSchema,
  mention: CountSchema,
  reaction: CountSchema,
  "subscribed-channel": CountSchema,
});

const InboxSummaryResponseSchema = matchesWire<InboxSummaryResponse>()(
  Schema.Struct({
    activity: CountSchema,
    agentJoinRequests: CountSchema,
    alerts: CountSchema,
    deactivatedQuietAgents: CountSchema,
    deactivationOffers: CountSchema,
    forYou: CountSchema,
    items: Schema.Struct({ byReason: ByReasonSchema, total: CountSchema }),
    nudges: CountSchema,
  }),
);

const inboxSummaryRoute: Route<Caller | Inbox> = {
  handle: () =>
    Effect.gen(function* inboxSummaryRouteHandler() {
      const caller = yield* Effect.tap(Caller, refuseNoReply);
      const inbox = yield* Inbox;
      const answer = yield* inbox.inbox(caller);
      const summary = inboxSummaryOf({ inbox: answer, me: caller.name });
      return yield* HttpServerResponse.schemaJson(InboxSummaryResponseSchema)(summary);
    }),
  method: "GET",
  path: inboxSummaryPath,
};

const inboxSummaryRoutes: readonly Route<Caller | Inbox>[] = [inboxSummaryRoute];

const BoardUpdateResponseSchema = matchesWire<BoardUpdateResponse>()(
  Schema.Struct({ running: Schema.String, version: Schema.String }),
);

const inboxSummaryResponseSchemas = {
  BoardUpdateResponse: BoardUpdateResponseSchema,
  InboxSummaryResponse: InboxSummaryResponseSchema,
};

export { BoardUpdateResponseSchema, inboxSummaryResponseSchemas, inboxSummaryRoutes };
