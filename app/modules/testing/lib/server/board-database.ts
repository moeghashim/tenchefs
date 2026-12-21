import { Array as Arr, Effect, Layer, Option, Order, String as Str } from "effect";
import type { FileSystem } from "effect";
import { Storage } from "../../../storage/server.ts";
import type { StorageUnavailable } from "../../../storage/server.ts";
import { identityFixture } from "./identities.ts";
import { testSqliteStorage } from "./storage.ts";
import { tokenHash } from "../../../identities/index.ts";

interface Seeding {
  readonly file: string;
  readonly name: string;
}

const HASH_LENGTH = 64;
const FIRST = 0;

function onBoardDatabase<Value>(
  file: string,
  work: Effect.Effect<Value, StorageUnavailable, Storage>,
): Effect.Effect<Value, never, FileSystem.FileSystem> {
  const onStore = Effect.gen(function* openBoardDatabase() {
    const store = yield* Layer.build(testSqliteStorage(file));
    return yield* Effect.provideContext(work, store);
  });
  return Effect.orDie(Effect.scoped(onStore));
}

function seededBoardDatabase({ file, name }: Seeding): Effect.Effect<void, never, FileSystem.FileSystem> {
  const letter = Option.getOrElse(Str.charAt(name, FIRST), () => "a");
  const hash = tokenHash(Str.repeat(HASH_LENGTH)(letter));
  const seeding = Effect.flatMap(Storage, (storage) =>
    storage.createIdentity(identityFixture(name, { kind: "human" }), hash),
  );
  return Effect.asVoid(onBoardDatabase(file, seeding));
}

function namesInBoardDatabase(file: string): Effect.Effect<readonly string[], never, FileSystem.FileSystem> {
  const names = Effect.flatMap(Storage, (storage) => storage.listIdentities());
  return Effect.map(onBoardDatabase(file, names), (identities) =>
    Arr.sort(
      Arr.map(identities, ({ name }) => String(name)),
      Order.String,
    ),
  );
}

export { namesInBoardDatabase, seededBoardDatabase };
