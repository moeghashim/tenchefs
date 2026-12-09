import type { Caller, IdentityChanges } from "./auth.ts";
import type { Identity, IdentityName } from "../../index.ts";
import { announced, requireOwnerOrAdmin } from "./auth.ts";
import { identityNoReplyPath, isNoReply, noReplyRefused } from "../../no-replies.ts";
import { identityNotFound, nameParam } from "./routes.ts";
import { Effect } from "effect";
import { HttpServerResponse } from "effect/http";
import { IdentityResponseSchema } from "./wire.ts";
import type { Refusal } from "../../../http/index.ts";
import type { Route } from "../../../http/server.ts";
import type { SetNoReplyResult } from "../../../storage/server.ts";
import { Storage } from "../../../storage/server.ts";

const FORBIDDEN = 403;

function changedNoReply(name: IdentityName, result: SetNoReplyResult): Effect.Effect<Identity, Refusal> {
  if (result.status === "set") {
    return Effect.succeed(result.identity);
  }
  if (result.status === "human") {
    return Effect.fail({
      code: "identity_kind",
      message: `${name} is a human identity; only an agent can be a no-reply agent.`,
      status: FORBIDDEN,
    });
  }
  return Effect.fail(identityNotFound(name));
}

function noReplyFlagRoute(method: "PUT" | "DELETE"): Route<Caller | Storage | IdentityChanges> {
  return {
    handle: (params) =>
      Effect.gen(function* setNoReplyRoute() {
        const name = yield* nameParam(params);
        yield* requireOwnerOrAdmin(name);
        const storage = yield* Storage;
        const result = yield* storage.setNoReply(name, method === "PUT");
        const identity = yield* Effect.flatMap(changedNoReply(name, result), announced);
        return yield* HttpServerResponse.schemaJson(IdentityResponseSchema)({ identity });
      }),
    method,
    path: identityNoReplyPath,
  };
}

export function refuseNoReply(identity: Readonly<Identity>): Effect.Effect<void, Refusal> {
  if (isNoReply(identity)) {
    return Effect.fail(noReplyRefused(identity.name));
  }
  return Effect.void;
}

export const noReplyRoutes: readonly Route<Caller | Storage | IdentityChanges>[] = [
  noReplyFlagRoute("PUT"),
  noReplyFlagRoute("DELETE"),
];

export { noReplyRefused } from "../../no-replies.ts";
