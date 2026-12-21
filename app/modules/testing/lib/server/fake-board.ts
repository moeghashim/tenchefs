import { Array as Arr, Effect, FileSystem, Layer, Option, Path, Ref, String as Str } from "effect";
import { HttpServer, HttpServerResponse } from "effect/http";
import { nodeHttpServer, serverUrl } from "../../../http/server.ts";
import type { Scope } from "effect";
import type { ServiceHost } from "./service-host.ts";

interface FakeBoardOptions {
  readonly on: ServiceHost;
  readonly runs: string;
  readonly broken?: readonly string[];
  readonly started?: (version: string) => Effect.Effect<void>;
}

interface FakeBoard {
  readonly port: number;
  readonly url: string;
}

const OK = 200;
const UNAVAILABLE = 503;
const LISTEN = { host: "127.0.0.1", port: 0 } as const;
const TIME = "2026-01-01T00:00:00.000Z";

function runningIn(on: ServiceHost): Effect.Effect<Option.Option<string>, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* readRunning() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const text = yield* Effect.option(fs.readFileString(path.join(on.folder, "running")));
    return Option.filter(Option.map(text, Str.trim), Str.isNonEmpty);
  });
}

function healthOf(version: Option.Option<string>, broken: readonly string[]): HttpServerResponse.HttpServerResponse {
  if (Option.isNone(version) || Arr.contains(broken, version.value)) {
    const down = { error: { code: "storage_unavailable", message: "The fake board is down." } };
    return HttpServerResponse.jsonUnsafe(down, { status: UNAVAILABLE });
  }
  return HttpServerResponse.jsonUnsafe({ status: "ok", time: TIME, version: version.value }, { status: OK });
}

function fakeBoard({
  broken = [],
  on,
  runs,
  started = () => Effect.void,
}: FakeBoardOptions): Effect.Effect<FakeBoard, never, FileSystem.FileSystem | Path.Path | Scope.Scope> {
  return Effect.gen(function* startFakeBoard() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* Effect.orDie(fs.writeFileString(path.join(on.folder, "installed"), runs));
    yield* Effect.orDie(fs.writeFileString(path.join(on.folder, "running"), runs));
    const seen = yield* Ref.make(Option.some(runs));
    const answer = Effect.gen(function* answerHealth() {
      const version = yield* runningIn(on).pipe(
        Effect.provideService(FileSystem.FileSystem, fs),
        Effect.provideService(Path.Path, path),
      );
      const before = yield* Ref.getAndSet(seen, version);
      if (Option.isSome(version) && !Option.contains(before, version.value)) {
        yield* started(version.value);
      }
      return healthOf(version, broken);
    });
    const serving = HttpServer.serve(answer).pipe(Layer.provideMerge(nodeHttpServer(LISTEN)));
    const server = yield* Layer.build(serving);
    const url = yield* Effect.provideContext(serverUrl, server);
    return { port: Number(new URL(url).port), url };
  }).pipe(Effect.orDie);
}

export { type FakeBoard, type FakeBoardOptions, fakeBoard };
