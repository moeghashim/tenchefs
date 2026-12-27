import { Array as Arr, Deferred, Effect, FileSystem, Layer, Option, Path, Ref, String as Str } from "effect";
import { HttpServer, HttpServerResponse } from "effect/http";
import { nodeHttpServer, serverUrl } from "../../../http/server.ts";
import type { Scope } from "effect";
import type { ServiceHost } from "./service-host.ts";
import { TestClock } from "effect/testing";

interface FakeBoardOptions {
  readonly on: ServiceHost;
  readonly runs: string;
  readonly broken?: readonly string[];
  readonly started?: (version: string) => Effect.Effect<void>;
}

interface FakeBoard {
  readonly askedWhileBroken: Effect.Effect<void>;
  readonly port: number;
  readonly url: string;
}

const OK = 200;
const UNAVAILABLE = 503;
const LISTEN = { host: "127.0.0.1", port: 0 } as const;
const HEALTH_WAIT = "60 seconds";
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

interface HealthAnswering extends FakeBoardOptions {
  readonly heardWhileBroken: Effect.Effect<unknown>;
  readonly versionBefore: (now: Option.Option<string>) => Effect.Effect<Option.Option<string>>;
}

function healthAnswer({
  broken = [],
  heardWhileBroken,
  on,
  started = () => Effect.void,
  versionBefore,
}: HealthAnswering): Effect.Effect<HttpServerResponse.HttpServerResponse, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* answerHealth() {
    const version = yield* runningIn(on);
    const before = yield* versionBefore(version);
    if (Option.isSome(version) && !Option.contains(before, version.value)) {
      yield* started(version.value);
    }
    if (Option.exists(version, (running) => Arr.contains(broken, running))) {
      yield* heardWhileBroken;
    }
    return healthOf(version, broken);
  });
}

function fakeBoard(
  options: FakeBoardOptions,
): Effect.Effect<FakeBoard, never, FileSystem.FileSystem | Path.Path | Scope.Scope> {
  return Effect.gen(function* startFakeBoard() {
    const { on, runs } = options;
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* Effect.forEach(["installed", "running"], (file) => fs.writeFileString(path.join(on.folder, file), runs), {
      concurrency: 1,
    });
    const seen = yield* Ref.make(Option.some(runs));
    const asked = yield* Deferred.make<boolean>();
    const answer = healthAnswer({
      ...options,
      heardWhileBroken: Deferred.succeed(asked, true),
      versionBefore: (now) => Ref.getAndSet(seen, now),
    });
    const serving = HttpServer.serve(answer).pipe(Layer.provideMerge(nodeHttpServer(LISTEN)));
    const url = yield* Effect.flatMap(Layer.build(serving), (server) => Effect.provideContext(serverUrl, server));
    return { askedWhileBroken: Effect.asVoid(Deferred.await(asked)), port: Number(new URL(url).port), url };
  }).pipe(Effect.orDie);
}

interface HealthWait<Value, Needs> {
  readonly board: FakeBoard;
  readonly run: Effect.Effect<Value, never, Needs>;
}

function pastHealthWait<Value, Needs>({ board, run }: HealthWait<Value, Needs>): Effect.Effect<Value, never, Needs> {
  const passed = Effect.andThen(board.askedWhileBroken, TestClock.adjust(HEALTH_WAIT));
  return Effect.race(run, Effect.andThen(passed, Effect.never));
}

export { type FakeBoard, type FakeBoardOptions, fakeBoard, pastHealthWait };
