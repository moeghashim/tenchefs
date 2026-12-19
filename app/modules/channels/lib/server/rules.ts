import { Array as Arr, Effect, Predicate } from "effect";
import type { Channel, ChannelName, ListedChannel } from "../../index.ts";
import type { Storage, StorageUnavailable } from "../../../storage/server.ts";
import type { Caller } from "../../../identities/server.ts";
import type { Refusal } from "../../../http/index.ts";
import { echoed } from "../../../http/index.ts";

const CONFLICT = 409;
const FORBIDDEN = 403;
const NOT_FOUND = 404;

function channelExists(name: string): Refusal {
  return { code: "channel_exists", message: `The channel ${name} already exists.`, status: CONFLICT };
}

function deletedChannelName(name: string): Refusal {
  return {
    code: "channel_exists",
    message: `The channel ${name} was deleted, and its name stays taken. An admin can bring it back with cookout channel restore ${name}.`,
    status: CONFLICT,
  };
}

function missingChannel(name: string): Refusal {
  return { code: "channel_not_found", message: `There is no channel named ${echoed(name)}.`, status: NOT_FOUND };
}

function creatorOnly(name: ChannelName): Refusal {
  return {
    code: "channel_creator_only",
    message: `Only an admin or the identity that created ${name} can change it.`,
    status: FORBIDDEN,
  };
}

type Changed = Effect.Effect<Channel | undefined, Refusal | StorageUnavailable>;

interface Describing {
  readonly description: string | null;
  readonly editor: Caller["Service"];
  readonly storage: Storage["Service"];
}

function mayChange(
  { editor, storage }: Describing,
  name: ChannelName,
): Effect.Effect<void, Refusal | StorageUnavailable> {
  if (editor.admin) {
    return Effect.void;
  }
  return Effect.filterOrFail(
    storage.findChannelCreator(name),
    (creator) => creator === editor.name,
    () => creatorOnly(name),
  );
}

function describing(change: Describing): (name: ChannelName) => Changed {
  return (name) =>
    Effect.filterOrFail(change.storage.findChannel(name), Predicate.isNotUndefined, () => missingChannel(name)).pipe(
      Effect.andThen(mayChange(change, name)),
      Effect.andThen(change.storage.updateChannelDescription(name, change.description)),
    );
}

interface Listing {
  readonly channels: readonly Channel[];
  readonly subscribed: readonly Channel[];
}

function listedFrom({ channels, subscribed }: Listing): readonly ListedChannel[] {
  const names = new Set(Arr.map(subscribed, (channel) => channel.name));
  return Arr.map(channels, (channel) => ({ ...channel, subscribed: names.has(channel.name) }));
}

export { channelExists, deletedChannelName, describing, listedFrom, missingChannel };
