import { Caller, announced, offlineAlertsOff, ownsAgent } from "./auth.ts";
import { Effect, Predicate } from "effect";
import { identityNotFound, nameParam } from "./routes.ts";
import { HttpServerResponse } from "effect/http";
import type { Identity } from "../../index.ts";
import type { IdentityChanges } from "./auth.ts";
import { IdentityResponseSchema } from "./wire.ts";
import type { Refusal } from "../../../http/index.ts";
import type { Route } from "../../../http/server.ts";
import type { SetOfflineAlertsResult } from "../../../storage/server.ts";
import { Storage } from "../../../storage/server.ts";
import { identityOfflineAlertsPath } from "../../offline-alerts.ts";

const FORBIDDEN = 403;

function changedAlerts(name: string, result: SetOfflineAlertsResult): Effect.Effect<Identity, Refusal> {
  if (result.status === "set") {
    return Effect.succeed(result.identity);
  }
  if (result.status === "human") {
    return Effect.fail({
      code: "identity_kind",
      message: `${name} is a human identity; only an agent has offline alerts.`,
      status: FORBIDDEN,
    });
  }
  return Effect.fail(identityNotFound(name));
}

function ownedByCaller(name: string, found: Identity | undefined): Effect.Effect<void, Refusal, Caller> {
  return Effect.flatMap(Caller, (caller) => {
    if (Predicate.isUndefined(found) || found.kind !== "agent" || ownsAgent({ caller, target: found })) {
      return Effect.void;
    }
    return Effect.fail({
      code: "not_owner",
      message: `Only the human who owns ${name} can do this.`,
      status: FORBIDDEN,
    });
  });
}

function offlineAlertsRoute(method: "PUT" | "DELETE"): Route<Caller | Storage | IdentityChanges> {
  const on = method === "PUT";
  return {
    handle: (params) =>
      Effect.gen(function* setOfflineAlertsRoute() {
        const name = yield* nameParam(params);
        const storage = yield* Storage;
        const found = yield* storage.findIdentityByName(name);
        yield* ownedByCaller(name, found);
        const result = yield* storage.setOfflineAlerts(name, on);
        const identity = yield* changedAlerts(name, result);
        yield* Effect.when(offlineAlertsOff(name), Effect.succeed(!on));
        yield* announced(identity);
        return yield* HttpServerResponse.schemaJson(IdentityResponseSchema)({ identity });
      }),
    method,
    path: identityOfflineAlertsPath,
  };
}

export const offlineAlertsRoutes: readonly Route<Caller | Storage | IdentityChanges>[] = [
  offlineAlertsRoute("PUT"),
  offlineAlertsRoute("DELETE"),
];
