import type { Connected, StreamRequest } from "./source.ts";
import { Effect, Schema, Stream } from "effect";
import { IdentityDeletedEventSchema, IdentityEventSchema } from "./wire.ts";
import { RoleDeletedEventSchema, RoleEventSchema, Roles } from "../../../roles/server.ts";
import type { Identity } from "../../../identities/index.ts";
import { IdentityChanges } from "../../../identities/server.ts";
import type { IdentityEvent } from "../../index.ts";
import { asksForAllChannels } from "./all-channels.ts";
import { sseEvent } from "./source.ts";

const identityDeletedEvent = sseEvent(IdentityDeletedEventSchema);
const roleEvent = sseEvent(RoleEventSchema);
const roleDeletedEvent = sseEvent(RoleDeletedEventSchema);

type IdentitySourceNeeds = IdentityChanges | Roles;

const encodeIdentityEvent = Schema.encodeEffect(Schema.fromJsonString(IdentityEventSchema));

function identityEvent(
  identity: Identity,
): Effect.Effect<{ readonly data: string; readonly event: IdentityEvent["type"] }> {
  return Effect.map(Effect.orDie(encodeIdentityEvent({ identity, type: "identity" })), (data) => ({
    data,
    event: "identity" as const,
  }));
}

function identities(request: StreamRequest): Connected<IdentityChanges> {
  return Effect.gen(function* subscribeToIdentities() {
    if (!asksForAllChannels(request)) {
      return Stream.empty;
    }
    const changes = yield* IdentityChanges;
    const changed = yield* changes.changed;
    return Stream.fromSubscription(changed).pipe(Stream.mapEffect(identityEvent));
  });
}

function identityDeletions(request: StreamRequest): Connected<IdentityChanges> {
  return Effect.gen(function* subscribeToIdentityDeletions() {
    if (!asksForAllChannels(request)) {
      return Stream.empty;
    }
    const changes = yield* IdentityChanges;
    const deleted = yield* changes.deleted;
    return Stream.fromSubscription(deleted).pipe(
      Stream.mapEffect((identity) => identityDeletedEvent({ identity, type: "identity-deleted" })),
    );
  });
}

function roles(): Connected<Roles> {
  return Effect.gen(function* subscribeToRoles() {
    const service = yield* Roles;
    const changes = yield* service.changes;
    return Stream.fromSubscription(changes).pipe(
      Stream.mapEffect((change) => {
        if (change.type === "role") {
          return roleEvent(change);
        }
        return roleDeletedEvent(change);
      }),
    );
  });
}

export { type IdentitySourceNeeds, identities, identityDeletions, roles };
