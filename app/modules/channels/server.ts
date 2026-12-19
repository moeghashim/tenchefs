/**
 * Channels on the backend: the `Channels` service over `Storage`, and the
 * routes that create, list, get, change, delete and restore channels. Any identity can create a
 * channel, which subscribes it if it is a person; only an admin or its creator can change its description; only an
 * admin can delete or restore one. A delete is soft: the
 * channel is hidden with everything in it, its name stays taken, and a restore brings it back as it was. The routes
 * sit behind the server's token gate.
 */
import { Caller, requireAdmin } from "../identities/server.ts";
import type { Channel, ChannelName, ListedChannel } from "./index.ts";
import {
  ChannelResponseSchema,
  CreateChannelRequestSchema,
  ListChannelsQuerySchema,
  ListChannelsResponseSchema,
  UpdateChannelRequestSchema,
  stampedChannel,
} from "./lib/server/wire.ts";
import { Context, DateTime, Effect, Layer, PubSub } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { channelExists, deletedChannelName, describing, listedFrom, missingChannel } from "./lib/server/rules.ts";
import { channelPath, channelRestorePath, channelsPath, isChannelName } from "./index.ts";
import type { Refusal } from "../http/index.ts";
import type { Route } from "../http/server.ts";
import type { Scope } from "effect";
import { Storage } from "../storage/server.ts";
import type { StorageUnavailable } from "../storage/server.ts";
import { isoTimeOf } from "../time/server.ts";

type NewChannel = typeof CreateChannelRequestSchema.Type;

interface CreatedChannel {
  readonly channel: Channel;
  readonly creator: Caller["Service"]["name"];
}

const CREATED = 201;
const PATH_BASE = "http://cookout.invalid";

interface Publishers {
  readonly created: (created: CreatedChannel) => Effect.Effect<boolean>;
  readonly deleted: (channel: Channel) => Effect.Effect<boolean>;
  readonly restored: (channel: Channel) => Effect.Effect<boolean>;
  readonly updated: (channel: Channel) => Effect.Effect<boolean>;
}

interface ChannelsNeeds {
  readonly publish: Publishers;
  readonly storage: Storage["Service"];
}

type Stored = ReturnType<Storage["Service"]["createChannel"]>;

function stored(storage: Storage["Service"], channel: Channel, creator: Caller["Service"]): Stored {
  return storage.createChannel(channel, creator.name, creator.kind === "human");
}

function changing<Failure>(
  name: string,
  change: (name: ChannelName) => Effect.Effect<Channel | undefined, Failure>,
): Effect.Effect<Channel, Refusal | Failure> {
  if (!isChannelName(name)) {
    return Effect.fail(missingChannel(name));
  }
  return Effect.filterOrFail(
    change(name),
    (changed): changed is Channel => typeof changed === "object",
    () => missingChannel(name),
  );
}

function channelsOn({
  publish,
  storage,
}: ChannelsNeeds): Omit<ChannelsService, "created" | "deleted" | "restored" | "updated"> {
  return {
    create: (creator, fields) =>
      Effect.gen(function* createChannel() {
        const now = yield* DateTime.now;
        const channel = stampedChannel({ ...fields, createdAt: isoTimeOf(now) });
        const outcome = yield* stored(storage, channel, creator);
        if (outcome === "name_taken") {
          return yield* Effect.fail(channelExists(channel.name));
        }
        if (outcome === "name_deleted") {
          return yield* Effect.fail(deletedChannelName(channel.name));
        }
        yield* publish.created({ channel, creator: creator.name });
        return channel;
      }),
    get: (name) =>
      Effect.gen(function* getChannel() {
        if (!isChannelName(name)) {
          return yield* Effect.fail(missingChannel(name));
        }
        const found = yield* storage.findChannel(name);
        if (typeof found === "object") {
          return found;
        }
        return yield* Effect.fail(missingChannel(name));
      }),
    list: (caller, query) =>
      Effect.gen(function* listChannels() {
        const subscribed = yield* storage.listSubscribedChannels(caller.name);
        if (query.subscribed === "true") {
          return listedFrom({ channels: subscribed, subscribed });
        }
        const channels = yield* storage.listChannels();
        return listedFrom({ channels, subscribed });
      }),
    remove: (name) =>
      changing(name, (channel) =>
        Effect.flatMap(DateTime.now, (now) => storage.deleteChannel(channel, isoTimeOf(now))),
      ).pipe(Effect.tap(publish.deleted)),
    restore: (name) => changing(name, storage.restoreChannel).pipe(Effect.tap(publish.restored)),
    update: (editor, name, { description }) =>
      changing(name, describing({ description, editor, storage })).pipe(Effect.tap(publish.updated)),
  };
}

/**
 * The refusal for a channel that doesn't exist, 404 `channel_not_found`, for
 * every route that names a channel.
 */
export const channelNotFound: (name: string) => Refusal = missingChannel;

export interface ChannelsService {
  /**
   * Makes a channel, stamped with the current time, and subscribes `creator` to it in the same storage change when
   * `creator` is a person; an agent is never subscribed.
   * Refuses with 409 `channel_exists` when the name is in use, by a channel or a deleted one; for a deleted one the
   * message says an admin can restore it.
   */
  readonly create: (
    creator: Caller["Service"],
    channel: NewChannel,
  ) => Effect.Effect<Channel, Refusal | StorageUnavailable>;
  /**
   * Every channel created from now on, with its creator, for as long as the scope lasts: the live stream sends each
   * as a `channel` event, and as a `subscription` event to its creator when that is a person.
   */
  readonly created: Effect.Effect<PubSub.Subscription<CreatedChannel>, never, Scope.Scope>;
  /** Every channel deleted from now on, for as long as the scope lasts: the live stream sends each as a `channel-deleted` event. */
  readonly deleted: Effect.Effect<PubSub.Subscription<Channel>, never, Scope.Scope>;
  /**
   * Every channel, or for `subscribed: "true"` only the ones `caller` subscribes to, sorted by name, each with whether
   * `caller` subscribes to it.
   */
  readonly list: (
    caller: Caller["Service"],
    query: typeof ListChannelsQuerySchema.Type,
  ) => Effect.Effect<readonly ListedChannel[], StorageUnavailable>;
  /** The channel named `name`. Refuses with 404 `channel_not_found` when there is none. */
  readonly get: (name: string) => Effect.Effect<Channel, Refusal | StorageUnavailable>;
  /**
   * Deletes the channel named `name`, softly: it and everything in it (threads, replies, mentions, read positions,
   * subscriptions, schedules, attachments) are kept but hidden from every list, search, the Inbox and the live
   * stream, its schedules don't fire, and its name stays taken. Its pending webhook deliveries are dropped. Refuses
   * with 404 `channel_not_found` when there is none. Answers the deleted channel.
   */
  readonly remove: (name: string) => Effect.Effect<Channel, Refusal | StorageUnavailable>;
  /**
   * Brings back the deleted channel named `name` with everything in it, as it was. Refuses with 404
   * `channel_not_found` when there is no deleted channel by that name. Answers the restored channel.
   */
  readonly restore: (name: string) => Effect.Effect<Channel, Refusal | StorageUnavailable>;
  /** Every channel restored from now on, for as long as the scope lasts: the live stream sends each as a `channel` event. */
  readonly restored: Effect.Effect<PubSub.Subscription<Channel>, never, Scope.Scope>;
  /**
   * Sets the description of the channel named `name`, or clears it for `null`, when `editor` is an admin or the
   * channel's creator. Refuses with 404 `channel_not_found` when there is no channel by that name, and else with 403
   * `channel_creator_only` for anyone else. Answers the changed channel.
   */
  readonly update: (
    editor: Caller["Service"],
    name: string,
    change: typeof UpdateChannelRequestSchema.Type,
  ) => Effect.Effect<Channel, Refusal | StorageUnavailable>;
  /** Every channel changed from now on, for as long as the scope lasts: the live stream sends each as a `channel` event. */
  readonly updated: Effect.Effect<PubSub.Subscription<Channel>, never, Scope.Scope>;
}

export class Channels extends Context.Service<Channels, ChannelsService>()(
  "@ai-hero/cookout/channels/server/Channels",
) {}

/** `Channels` on the running `Storage`. */
export const channelsLayer: Layer.Layer<Channels, never, Storage> = Layer.effect(
  Channels,
  Effect.gen(function* channelsOnStorage() {
    const storage = yield* Storage;
    const createdHub = yield* PubSub.unbounded<CreatedChannel>();
    const deletedHub = yield* PubSub.unbounded<Channel>();
    const restoredHub = yield* PubSub.unbounded<Channel>();
    const updatedHub = yield* PubSub.unbounded<Channel>();
    const publish: Publishers = {
      created: (created) => PubSub.publish(createdHub, created),
      deleted: (channel) => PubSub.publish(deletedHub, channel),
      restored: (channel) => PubSub.publish(restoredHub, channel),
      updated: (channel) => PubSub.publish(updatedHub, channel),
    };
    return {
      ...channelsOn({ publish, storage }),
      created: PubSub.subscribe(createdHub),
      deleted: PubSub.subscribe(deletedHub),
      restored: PubSub.subscribe(restoredHub),
      updated: PubSub.subscribe(updatedHub),
    };
  }),
);

/**
 * The channel routes, for the server's route list. They need `Channels`, which `channelsLayer` provides, and
 * `Caller`, which the token gate provides.
 */
export const channelRoutes: readonly Route<Caller | Channels>[] = [
  {
    handle: () =>
      Effect.gen(function* createChannelRoute() {
        const fields = yield* HttpServerRequest.schemaBodyJson(CreateChannelRequestSchema, { errors: "all" });
        const caller = yield* Caller;
        const channels = yield* Channels;
        const channel = yield* channels.create(caller, fields);
        return yield* HttpServerResponse.schemaJson(ChannelResponseSchema)({ channel }, { status: CREATED });
      }),
    method: "POST",
    path: channelsPath,
  },
  {
    handle: () =>
      Effect.gen(function* listChannelsRoute() {
        const request = yield* HttpServerRequest.HttpServerRequest;
        const search = HttpServerRequest.searchParamsFromURL(new URL(request.url, PATH_BASE));
        const query = yield* HttpServerRequest.schemaSearchParams(ListChannelsQuerySchema, { errors: "all" }).pipe(
          Effect.provideService(HttpServerRequest.ParsedSearchParams, search),
        );
        const service = yield* Channels;
        const caller = yield* Caller;
        const channels = yield* service.list(caller, query);
        return yield* HttpServerResponse.schemaJson(ListChannelsResponseSchema)({ channels });
      }),
    method: "GET",
    path: channelsPath,
  },
  {
    handle: (params) =>
      Effect.gen(function* getChannelRoute() {
        const channels = yield* Channels;
        const channel = yield* channels.get(String(params["name"]));
        return yield* HttpServerResponse.schemaJson(ChannelResponseSchema)({ channel });
      }),
    method: "GET",
    path: channelPath,
  },
  {
    handle: (params) =>
      Effect.gen(function* updateChannelRoute() {
        const change = yield* HttpServerRequest.schemaBodyJson(UpdateChannelRequestSchema, { errors: "all" });
        const caller = yield* Caller;
        const channels = yield* Channels;
        const channel = yield* channels.update(caller, String(params["name"]), change);
        return yield* HttpServerResponse.schemaJson(ChannelResponseSchema)({ channel });
      }),
    method: "PATCH",
    path: channelPath,
  },
  {
    handle: (params) =>
      Effect.gen(function* deleteChannelRoute() {
        yield* requireAdmin;
        const channels = yield* Channels;
        const channel = yield* channels.remove(String(params["name"]));
        return yield* HttpServerResponse.schemaJson(ChannelResponseSchema)({ channel });
      }),
    method: "DELETE",
    path: channelPath,
  },
  {
    handle: (params) =>
      Effect.gen(function* restoreChannelRoute() {
        yield* requireAdmin;
        const channels = yield* Channels;
        const channel = yield* channels.restore(String(params["name"]));
        return yield* HttpServerResponse.schemaJson(ChannelResponseSchema)({ channel });
      }),
    method: "POST",
    path: channelRestorePath,
  },
];

/** The Schemas of a channel and its name, for other modules' answers that hold channels. */
export { ChannelNameSchema, ChannelSchema } from "./lib/server/wire.ts";

/** The response Schemas of the channel routes, for the SDK's generated validators. */
export const channelResponseSchemas = {
  ChannelResponse: ChannelResponseSchema,
  ListChannelsResponse: ListChannelsResponseSchema,
};
