import type { Channel, ChannelName } from "../../../channels/index.ts";
import { Effect, Predicate, Schema } from "effect";
import type { IdentityName } from "../../../identities/index.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import type { StorageUnavailable } from "./errors.ts";
import { isIdentityName } from "../../../identities/index.ts";
import { unreadable } from "./errors.ts";

type Fails<Value> = Effect.Effect<Value, StorageUnavailable>;

type Find = (name: ChannelName) => Fails<Channel | undefined>;

interface ChannelUpdatesSection {
  readonly findChannelCreator: (name: ChannelName) => Fails<IdentityName | null>;
  readonly updateChannelDescription: (name: ChannelName, description: string | null) => Fails<Channel | undefined>;
}

const CreatorName = Schema.String.pipe(Schema.refine(isIdentityName));

const CreatorRow = Schema.Struct({ created_by: Schema.NullOr(CreatorName) });

function described(channel: Channel, description: string | null): Channel {
  if (typeof description === "string") {
    return { createdAt: channel.createdAt, description, name: channel.name };
  }
  return { createdAt: channel.createdAt, name: channel.name };
}

interface MemoryChannels {
  readonly creators: Map<ChannelName, IdentityName>;
  readonly live: Map<ChannelName, Channel>;
}

interface MemoryChannelUpdates extends ChannelUpdatesSection {
  readonly forgetCreator: (creator: IdentityName) => Effect.Effect<void>;
}

interface SqlChannels {
  readonly db: SqlDatabase;
  readonly findLive: Find;
}

function forgetCreatorIn(creators: Map<ChannelName, IdentityName>, creator: IdentityName): Effect.Effect<void> {
  return Effect.sync(() => {
    for (const [name, by] of creators) {
      if (by === creator) {
        creators.delete(name);
      }
    }
  });
}

function memoryChannelUpdates({ creators, live }: MemoryChannels): MemoryChannelUpdates {
  return {
    findChannelCreator: (name) => Effect.sync(() => creators.get(name) ?? null),
    forgetCreator: (creator) => forgetCreatorIn(creators, creator),
    updateChannelDescription: (name, description) =>
      Effect.sync(() => {
        const found = live.get(name);
        if (Predicate.isUndefined(found)) {
          return found;
        }
        const changed = described(found, description);
        live.set(name, changed);
        return changed;
      }),
  };
}

function creatorOf(row: unknown): Fails<IdentityName | null> {
  if (Predicate.isUndefined(row)) {
    return Effect.succeed(null);
  }
  return Schema.decodeUnknownEffect(CreatorRow)(row).pipe(
    Effect.mapBoth({ onFailure: unreadable, onSuccess: ({ created_by: creator }) => creator }),
  );
}

function sqlChannelUpdates({ db, findLive }: SqlChannels): ChannelUpdatesSection {
  return {
    findChannelCreator: (name) =>
      Effect.flatMap(db.get("SELECT created_by FROM channels WHERE name = ?", name), creatorOf),
    updateChannelDescription: (name, description) =>
      db.transaction(
        Effect.gen(function* updateDescription() {
          const found = yield* findLive(name);
          if (Predicate.isUndefined(found)) {
            return found;
          }
          yield* db.run("UPDATE channels SET description = ? WHERE name = ?", description, name);
          return described(found, description);
        }),
      ),
  };
}

export { type ChannelUpdatesSection, memoryChannelUpdates, sqlChannelUpdates };
