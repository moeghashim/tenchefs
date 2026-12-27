import { Array as Arr, Effect, Option, Order, Record as Rec } from "effect";
import { AssetStore, Storage } from "../../../storage/server.ts";
import type {
  AssetStoreAttachment,
  AssetStoreAvatar,
  AssetStoreChannelUsage,
  AssetStoreCheckResponse,
  AssetStoreObject,
  AssetStoreTotal,
  AssetStoreUsageResponse,
} from "../../index.ts";
import type { Identity } from "../../../identities/index.ts";
import type { StorageUnavailable } from "../../../storage/server.ts";

type Named = AssetStoreAttachment | AssetStoreAvatar;

interface InUse {
  readonly attachments: readonly AssetStoreAttachment[];
  readonly avatars: readonly AssetStoreAvatar[];
}

interface Compared extends InUse {
  readonly deleted: readonly AssetStoreAttachment[];
  readonly held: ReadonlyMap<string, number>;
  readonly inUseBefore: InUse;
}

type Comparing<Value> = Effect.Effect<Value, StorageUnavailable, AssetStore | Storage>;

const NOTHING: AssetStoreTotal = { count: 0, size: 0 };
const ONE = 1;
const LARGEST = 10;

const largestFirst = Order.flip(Order.mapInput(Order.Number, ({ size }: { readonly size: number }) => size));

function avatarOf({ avatar, name }: Identity): Option.Option<AssetStoreAvatar> {
  return Option.map(Option.fromNullishOr(avatar), ({ id }) => ({ id, identity: name }));
}

const inUse: Effect.Effect<InUse, StorageUnavailable, Storage> = Effect.gen(function* listInUse() {
  const storage = yield* Storage;
  const attachments = yield* storage.listStoredAttachments("kept");
  const identities = yield* storage.listIdentities();
  return { attachments, avatars: Arr.getSomes(Arr.map(identities, avatarOf)) };
});

const compared: Comparing<Compared> = Effect.gen(function* compareStores() {
  const assets = yield* AssetStore;
  const storage = yield* Storage;
  const inUseBefore = yield* inUse;
  const objects = yield* assets.list;
  const inUseAfter = yield* inUse;
  const deleted = yield* storage.listStoredAttachments("deleted");
  return { ...inUseAfter, deleted, held: new Map(Arr.map(objects, ({ key, size }) => [key, size])), inUseBefore };
});

function idsOf(each: readonly Named[]): ReadonlySet<string> {
  return new Set(Arr.map(each, ({ id }) => id));
}

function objectsIn(held: Compared["held"]): readonly AssetStoreObject[] {
  return Arr.map([...held], ([key, size]: readonly [string, number]) => ({ key, size }));
}

function missingIn({ attachments, avatars, held, inUseBefore }: Compared): AssetStoreCheckResponse["missing"] {
  const before = idsOf([...inUseBefore.attachments, ...inUseBefore.avatars]);
  function isMissing({ id }: Named): boolean {
    return before.has(id) && !held.has(id);
  }
  const missing = { attachments: Arr.filter(attachments, isMissing), avatars: Arr.filter(avatars, isMissing) };
  return { ...missing, count: missing.attachments.length + missing.avatars.length };
}

function unreferencedIn({ attachments, avatars, deleted, held }: Compared): AssetStoreCheckResponse["unreferenced"] {
  const known = idsOf([...attachments, ...avatars, ...deleted]);
  const gone = Arr.filter(deleted, ({ id }) => held.has(id));
  const others = Arr.filter(objectsIn(held), ({ key }) => !known.has(key));
  return { attachments: gone, count: gone.length + others.length, others };
}

function totalOf(each: readonly { readonly size: number }[]): AssetStoreTotal {
  return Arr.reduce(each, NOTHING, ({ count, size }, one) => ({ count: count + ONE, size: size + one.size }));
}

function usageOf(posted: Arr.NonEmptyReadonlyArray<AssetStoreAttachment>): AssetStoreChannelUsage {
  return { channel: Arr.headNonEmpty(posted).channel, ...totalOf(posted) };
}

function channelsOf(attachments: readonly AssetStoreAttachment[]): AssetStoreUsageResponse["channels"] {
  const byChannel = Arr.groupBy(attachments, ({ channel }) => channel);
  return Arr.sort(Arr.map(Rec.values(byChannel), usageOf), largestFirst);
}

function usageIn(comparison: Compared): AssetStoreUsageResponse {
  const { attachments, avatars, held } = comparison;
  const posted = Arr.filter(attachments, ({ id }) => held.has(id));
  const worn = idsOf(avatars);
  const objects = objectsIn(held);
  const { attachments: gone, others } = unreferencedIn(comparison);
  return {
    avatars: totalOf(Arr.filter(objects, ({ key }) => worn.has(key))),
    channels: channelsOf(posted),
    largest: Arr.take(Arr.sort(posted, largestFirst), LARGEST),
    total: totalOf(objects),
    unreferenced: totalOf([...gone, ...others]),
  };
}

const checked: Comparing<AssetStoreCheckResponse> = Effect.map(compared, (comparison) => ({
  missing: missingIn(comparison),
  unreferenced: unreferencedIn(comparison),
}));

const missingCount: Comparing<number> = Effect.map(compared, (comparison) => missingIn(comparison).count);

const used: Comparing<AssetStoreUsageResponse> = Effect.map(compared, usageIn);

export { checked, missingCount, used };
