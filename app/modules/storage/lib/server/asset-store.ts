import { Array as Arr, Context, Effect, FileSystem, Layer, Option, Path, Predicate, Ref, Stream } from "effect";
import type { AttachmentId } from "../../../attachments/index.ts";
import type { AvatarId } from "../../../avatars/index.ts";
import { StorageUnavailable } from "./errors.ts";

type Fails<Value> = Effect.Effect<Value, StorageUnavailable>;

type AssetKey = AttachmentId | AvatarId;

interface HeldAsset {
  readonly key: string;
  readonly size: number;
}

interface ByteRange {
  readonly first: number;
  readonly last: number;
}

interface AssetStoreService {
  readonly list: Fails<readonly HeldAsset[]>;
  readonly put: (id: AssetKey, bytes: Uint8Array) => Fails<void>;
  readonly read: (id: AssetKey, range?: ByteRange) => Stream.Stream<Uint8Array, StorageUnavailable>;
  readonly remove: (ids: readonly AssetKey[]) => Fails<void>;
}

class AssetStore extends Context.Service<AssetStore, AssetStoreService>()(
  "@ai-hero/cookout/storage/lib/server/asset-store/AssetStore",
) {}

const OWNER_ONLY_FOLDER = 0o700;
const OWNER_ONLY_FILE = 0o600;
const ONE_AT_A_TIME = { concurrency: 1, discard: true } as const;
const STATS_AT_ONCE = { concurrency: 32 } as const;
const PARTIAL = ".partial";

function missing(id: AssetKey): StorageUnavailable {
  return StorageUnavailable.make({ message: `The asset store holds no bytes for asset ${id}.` });
}

function unavailable({ message }: { readonly message: string }): StorageUnavailable {
  return StorageUnavailable.make({ message });
}

const AFTER = 1;

function lengthOf({ first, last }: ByteRange): number {
  return last - first + AFTER;
}

function within(bytes: Uint8Array, range: ByteRange | undefined): Uint8Array {
  if (Predicate.isUndefined(range)) {
    return bytes;
  }
  return bytes.subarray(range.first, range.last + AFTER);
}

function heldIn(assets: ReadonlyMap<AssetKey, Uint8Array>): readonly HeldAsset[] {
  return Arr.map([...assets.entries()], ([key, bytes]: readonly [AssetKey, Uint8Array]) => ({
    key,
    size: bytes.length,
  }));
}

const openMemoryAssets: Effect.Effect<AssetStoreService> = Effect.gen(function* openMemoryAssets() {
  const held = yield* Ref.make<ReadonlyMap<AssetKey, Uint8Array>>(new Map());
  return {
    list: Effect.map(Ref.get(held), heldIn),
    put: (id, bytes) => Ref.update(held, (current) => new Map([...current, [id, Uint8Array.from(bytes)]])),
    read: (id, range) =>
      Stream.unwrap(
        Effect.flatMap(Ref.get(held), (current) =>
          Option.match(Option.fromNullishOr(current.get(id)), {
            onNone: () => Effect.fail(missing(id)),
            onSome: (bytes) => Effect.succeed(Stream.make(within(bytes, range))),
          }),
        ),
      ),
    remove: (ids) =>
      Ref.update(held, (current) => {
        const kept = new Map(current);
        for (const id of ids) {
          kept.delete(id);
        }
        return kept;
      }),
  };
});

interface DiskFolder {
  readonly fs: FileSystem.FileSystem;
  readonly path: Path.Path;
  readonly directory: string;
}

function diskPut({ directory, fs, path }: DiskFolder): AssetStoreService["put"] {
  return (id, bytes) => {
    const final = path.join(directory, id);
    const partial = path.join(directory, `${id}${PARTIAL}`);
    return fs.writeFile(partial, bytes, { mode: OWNER_ONLY_FILE }).pipe(
      Effect.andThen(fs.rename(partial, final)),
      Effect.tapError(() => Effect.ignore(fs.remove(partial, { force: true }))),
      Effect.mapError(unavailable),
    );
  };
}

function isFile(type: FileSystem.File.Type): boolean {
  return type === "File";
}

function heldFile({ directory, fs, path }: DiskFolder): (key: string) => Fails<Option.Option<HeldAsset>> {
  return (key) =>
    fs.stat(path.join(directory, key)).pipe(
      Effect.map(({ size, type }) =>
        Option.map(Option.liftPredicate(type, isFile), () => ({ key, size: Number(size) })),
      ),
      Effect.catchReason("PlatformError", "NotFound", () => Effect.succeedNone),
      Effect.mapError(unavailable),
    );
}

function diskList(folder: DiskFolder): AssetStoreService["list"] {
  const heldAt = heldFile(folder);
  return folder.fs.readDirectory(folder.directory).pipe(
    Effect.mapError(unavailable),
    Effect.flatMap((keys: readonly string[]) => Effect.forEach(keys, heldAt, STATS_AT_ONCE)),
    Effect.map(Arr.getSomes),
  );
}

function diskRead({ directory, fs, path }: DiskFolder): AssetStoreService["read"] {
  return (id, range) => {
    const part = Option.match(Option.fromUndefinedOr(range), {
      onNone: () => ({}),
      onSome: (asked) => ({ bytesToRead: lengthOf(asked), offset: asked.first }),
    });
    return fs.stream(path.join(directory, id), part).pipe(Stream.mapError(() => missing(id)));
  };
}

function openDiskAssets(
  directory: string,
): Effect.Effect<AssetStoreService, StorageUnavailable, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* openDiskFolder() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* fs.makeDirectory(directory, { mode: OWNER_ONLY_FOLDER, recursive: true }).pipe(Effect.mapError(unavailable));
    const folder = { directory, fs, path };
    return {
      list: diskList(folder),
      put: diskPut(folder),
      read: diskRead(folder),
      remove: (ids) =>
        Effect.forEach(ids, (id) => fs.remove(path.join(directory, id), { force: true }), ONE_AT_A_TIME).pipe(
          Effect.mapError(unavailable),
        ),
    };
  });
}

const memoryAssetStore: Layer.Layer<AssetStore> = Layer.effect(AssetStore, openMemoryAssets);

function diskAssetStore(
  directory: string,
): Layer.Layer<AssetStore, StorageUnavailable, FileSystem.FileSystem | Path.Path> {
  return Layer.effect(AssetStore, openDiskAssets(directory));
}

export { type AssetKey, AssetStore, type ByteRange, type HeldAsset, diskAssetStore, memoryAssetStore, missing };
