import { Array as Arr, Effect, Order, Predicate, Schema } from "effect";
import type { Channel, ChannelName } from "../../../channels/index.ts";
import { memoryChannelUpdates, sqlChannelUpdates } from "./channel-updates.ts";
import type { ChannelUpdatesSection } from "./channel-updates.ts";
import type { IdentityName } from "../../../identities/index.ts";
import type { IsoTime } from "../../../time/index.ts";
import { IsoTimeSchema } from "../../../time/server.ts";
import type { MemoryState } from "./memory-state.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import type { StorageUnavailable } from "./errors.ts";
import { isChannelName } from "../../../channels/index.ts";
import { unreadable } from "./errors.ts";

type Fails<Value> = Effect.Effect<Value, StorageUnavailable>;

interface ChannelsSection extends ChannelUpdatesSection {
  readonly createChannel: (channel: Channel, creator?: IdentityName, subscribe?: boolean) => Fails<CreateOutcome>;
  readonly listChannels: () => Fails<readonly Channel[]>;
  readonly findChannel: (name: ChannelName) => Fails<Channel | undefined>;
  readonly deleteChannel: (name: ChannelName, at: IsoTime) => Fails<Channel | undefined>;
  readonly restoreChannel: (name: ChannelName) => Fails<Channel | undefined>;
}

type CreateOutcome = "created" | "name_taken" | "name_deleted";

type Which = "live" | "deleted";

interface MemoryChannelsSection extends Omit<ChannelsSection, "deleteChannel" | "restoreChannel"> {
  readonly findDeletedChannel: (name: ChannelName) => Fails<Channel | undefined>;
  readonly markDeleted: (name: ChannelName, deleted: boolean) => void;
  readonly forgetCreator: (creator: IdentityName) => Effect.Effect<void>;
}

const CHANNEL_COLUMNS = "name, description, created_at";

const byName: Order.Order<Channel> = Order.mapInput(Order.String, (channel: Channel) => channel.name);

const ChannelRow = Schema.Struct({
  created_at: IsoTimeSchema,
  description: Schema.NullOr(Schema.String),
  name: Schema.String.pipe(Schema.refine(isChannelName)),
});

type ChannelRowType = typeof ChannelRow.Type;

function moveChannel(name: ChannelName, from: Map<ChannelName, Channel>, to: Map<ChannelName, Channel>): void {
  const channel = from.get(name);
  if (Predicate.isUndefined(channel)) {
    return;
  }
  from.delete(name);
  to.set(name, channel);
}

function memoryChannels(state: MemoryState): MemoryChannelsSection {
  const channels: Record<Which, Map<ChannelName, Channel>> = { deleted: new Map(), live: new Map() };
  const creators = new Map<ChannelName, IdentityName>();
  function open<Value>(work: () => Value): Fails<Value> {
    return Effect.andThen(state.ensureOpen, Effect.sync(work));
  }
  function create(channel: Channel, creator: IdentityName | undefined): CreateOutcome {
    if (channels.deleted.has(channel.name)) {
      return "name_deleted";
    }
    if (channels.live.has(channel.name)) {
      return "name_taken";
    }
    channels.live.set(channel.name, channel);
    if (typeof creator === "string") {
      creators.set(channel.name, creator);
    }
    return "created";
  }
  const updates = memoryChannelUpdates({ creators, live: channels.live });
  return {
    createChannel: (channel, creator) => open(() => create(channel, creator)),
    findChannel: (name) => open(() => channels.live.get(name)),
    findChannelCreator: (name) => Effect.andThen(state.ensureOpen, updates.findChannelCreator(name)),
    findDeletedChannel: (name) => open(() => channels.deleted.get(name)),
    forgetCreator: updates.forgetCreator,
    listChannels: () => open(() => Arr.sort([...channels.live.values()], byName)),
    markDeleted: (name, isDeleted) => {
      if (isDeleted) {
        moveChannel(name, channels.live, channels.deleted);
        return;
      }
      moveChannel(name, channels.deleted, channels.live);
    },
    updateChannelDescription: (name, description) =>
      Effect.andThen(state.ensureOpen, updates.updateChannelDescription(name, description)),
  };
}

interface ChannelDeleteParts extends Pick<MemoryChannelsSection, "findChannel" | "findDeletedChannel" | "markDeleted"> {
  readonly dropDeliveries: (channel: ChannelName) => void;
  readonly hideChannel: (channel: ChannelName) => Fails<void>;
  readonly showChannel: (channel: ChannelName) => Fails<void>;
}

function memoryChannelDeletes(parts: ChannelDeleteParts): Pick<ChannelsSection, "deleteChannel" | "restoreChannel"> {
  return {
    deleteChannel: (name) =>
      Effect.tap(parts.findChannel(name), (found) => {
        if (Predicate.isUndefined(found)) {
          return Effect.void;
        }
        parts.markDeleted(name, true);
        parts.dropDeliveries(name);
        return parts.hideChannel(name);
      }),
    restoreChannel: (name) =>
      Effect.tap(parts.findDeletedChannel(name), (found) => {
        if (Predicate.isUndefined(found)) {
          return Effect.void;
        }
        parts.markDeleted(name, false);
        return parts.showChannel(name);
      }),
  };
}

function fromRow({ created_at: createdAt, description, name }: ChannelRowType): Channel {
  if (typeof description === "string") {
    return { createdAt, description, name };
  }
  return { createdAt, name };
}

function toChannel(row: unknown): Fails<Channel> {
  return Schema.decodeUnknownEffect(ChannelRow)(row).pipe(
    Effect.mapBoth({ onFailure: unreadable, onSuccess: fromRow }),
  );
}

function insert(db: SqlDatabase, channel: Channel, creator: IdentityName | undefined): Fails<void> {
  return db.run(
    "INSERT INTO channels (name, description, created_at, created_by) VALUES (?, ?, ?, ?)",
    channel.name,
    channel.description ?? null,
    channel.createdAt,
    creator ?? null,
  );
}

const HIDE_MESSAGES = `UPDATE messages SET deleted_at = ?1, channel_deleted_at = ?1
  WHERE channel = ?2 AND deleted_at IS NULL`;

const SHOW_MESSAGES = `UPDATE messages SET deleted_at = NULL, channel_deleted_at = NULL
  WHERE channel = ? AND channel_deleted_at IS NOT NULL`;

const NameRow = Schema.Struct({ deleted_at: Schema.NullOr(Schema.String) });

function nameOutcome({ deleted_at: deletedAt }: typeof NameRow.Type): CreateOutcome {
  if (deletedAt === null) {
    return "name_taken";
  }
  return "name_deleted";
}

function takenBy(row: unknown): Fails<CreateOutcome> {
  if (Predicate.isUndefined(row)) {
    return Effect.succeed("created");
  }
  return Schema.decodeUnknownEffect(NameRow)(row).pipe(
    Effect.mapBoth({ onFailure: unreadable, onSuccess: nameOutcome }),
  );
}

const WHICH: Record<Which, string> = { deleted: "deleted_at IS NOT NULL", live: "deleted_at IS NULL" };

function findIn(db: SqlDatabase, name: ChannelName, which: Which): Fails<Channel | undefined> {
  return db.get(`SELECT ${CHANNEL_COLUMNS} FROM channels WHERE name = ? AND ${WHICH[which]}`, name).pipe(
    Effect.flatMap((row) => {
      if (typeof row === "object" && row !== null) {
        return toChannel(row);
      }
      return Effect.undefined;
    }),
  );
}

function deleteIn(db: SqlDatabase, name: ChannelName, at: IsoTime): Fails<Channel | undefined> {
  return db.transaction(
    Effect.gen(function* deleteChannel() {
      const found = yield* findIn(db, name, "live");
      if (typeof found === "object") {
        yield* db.run("UPDATE channels SET deleted_at = ? WHERE name = ?", at, name);
        yield* db.run(HIDE_MESSAGES, at, name);
        yield* db.run("DELETE FROM deliveries WHERE channel = ?", name);
      }
      return found;
    }),
  );
}

function restoreIn(db: SqlDatabase, name: ChannelName): Fails<Channel | undefined> {
  return db.transaction(
    Effect.gen(function* restoreChannel() {
      const found = yield* findIn(db, name, "deleted");
      if (typeof found === "object") {
        yield* db.run(SHOW_MESSAGES, name);
        yield* db.run("UPDATE channels SET deleted_at = NULL WHERE name = ?", name);
      }
      return found;
    }),
  );
}

function sqlChannels(db: SqlDatabase): ChannelsSection {
  return {
    ...sqlChannelUpdates({ db, findLive: (name) => findIn(db, name, "live") }),
    createChannel: (channel, creator, subscribe = true) =>
      db.transaction(
        Effect.gen(function* createChannel() {
          const taken = yield* Effect.flatMap(
            db.get("SELECT deleted_at FROM channels WHERE name = ?", channel.name),
            takenBy,
          );
          if (taken !== "created") {
            return taken;
          }
          yield* insert(db, channel, creator);
          if (typeof creator === "string" && subscribe) {
            yield* db.run("INSERT INTO subscriptions (identity_name, channel) VALUES (?, ?)", creator, channel.name);
          }
          return taken;
        }),
      ),
    deleteChannel: (name, at) => deleteIn(db, name, at),
    findChannel: (name) => findIn(db, name, "live"),
    listChannels: () =>
      db
        .all(`SELECT ${CHANNEL_COLUMNS} FROM channels WHERE deleted_at IS NULL ORDER BY name`)
        .pipe(Effect.flatMap((rows) => Effect.forEach(rows, (row) => toChannel(row), { concurrency: 1 }))),
    restoreChannel: (name) => restoreIn(db, name),
  };
}

export {
  CHANNEL_COLUMNS,
  type ChannelsSection,
  type MemoryChannelsSection,
  memoryChannelDeletes,
  memoryChannels,
  sqlChannels,
  toChannel,
};
export { memoryRoles } from "./roles-memory.ts";
export { memorySidebarSections } from "./sidebar-sections-memory.ts";
