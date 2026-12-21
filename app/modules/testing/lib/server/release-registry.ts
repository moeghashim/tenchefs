import { Array as Arr, ConfigProvider, Context, Effect, Layer, Option, Record, Ref } from "effect";
import { BoardUpdates, ReleaseRegistry, RunningVersion, releaseRegistryLive } from "../../../releases/server.ts";
import type { FailedUpdate } from "../../../releases/server.ts";
import type { ReleaseTrack } from "../../../presence/index.ts";
import type { Scope } from "effect";

type Published = Readonly<Record<string, string>> | { readonly failing: true };

interface ReleaseRegistryFakeService {
  readonly publish: (track: ReleaseTrack, version: string) => Effect.Effect<void>;
  readonly fail: Effect.Effect<void>;
  readonly reads: Effect.Effect<number>;
  readonly install: (version: string) => Effect.Effect<void>;
  readonly running: Effect.Effect<Context.Context<never>>;
  readonly updatesStarted: Effect.Effect<readonly string[]>;
  readonly leaveFailure: (failure: FailedUpdate) => Effect.Effect<void>;
}

class ReleaseRegistryFake extends Context.Service<ReleaseRegistryFake, ReleaseRegistryFakeService>()(
  "@ai-hero/cookout/testing/lib/server/release-registry/ReleaseRegistryFake",
) {}

const UNREACHABLE = "the test's registry has nothing published";
const NO_READS = 0;
const A_READ = 1;
const FAILING: Published = { failing: true };

function versionOn(tracks: Published, track: ReleaseTrack): Effect.Effect<string, string> {
  if ("failing" in tracks) {
    return Effect.fail(UNREACHABLE);
  }
  return Effect.mapError(Effect.fromOption(Record.get(tracks, track)), () => UNREACHABLE);
}

const fakeFrom = Effect.fnUntraced(function* startReleaseRegistryFake(running: string) {
  const published = yield* Ref.make<Published>({});
  const reads = yield* Ref.make(NO_READS);
  const installed = yield* Ref.make(running);
  const started = yield* Ref.make<readonly string[]>([]);
  const failure = yield* Ref.make(Option.none<FailedUpdate>());
  const registry = ReleaseRegistry.of({
    trackVersion: (track) =>
      Effect.andThen(
        Ref.update(reads, (count) => count + A_READ),
        Effect.flatMap(Ref.get(published), (tracks) => versionOn(tracks, track)),
      ),
  });
  const fake = ReleaseRegistryFake.of({
    fail: Ref.set(published, FAILING),
    install: (version) => Ref.set(installed, version),
    leaveFailure: (failed) => Ref.set(failure, Option.some(failed)),
    publish: (track, version) => Ref.update(published, (tracks) => ({ ...tracks, [track]: version })),
    reads: Ref.get(reads),
    running: Effect.map(Ref.get(installed), (version) => Context.make(RunningVersion, version)),
    updatesStarted: Ref.get(started),
  });
  const updates = BoardUpdates.of({
    start: (version) => Ref.update(started, Arr.append(version)),
    takeFailure: Ref.getAndSet(failure, Option.none()),
  });
  return Context.make(ReleaseRegistry, registry).pipe(
    Context.add(ReleaseRegistryFake, fake),
    Context.add(BoardUpdates, updates),
  );
});

interface RegistryOptions {
  readonly releaseRegistryUrl?: string;
  readonly runningVersion?: string;
}

type Registry = ReleaseRegistry | ReleaseRegistryFake;

function registryAt(
  url: string | null,
): Effect.Effect<Context.Context<ReleaseRegistry> | Context.Context<never>, never, Scope.Scope> {
  if (url === null) {
    return Effect.succeed(Context.empty());
  }
  const npm = ConfigProvider.fromEnv({ env: { NPM_CONFIG_REGISTRY: url } });
  return Effect.provideService(Layer.build(releaseRegistryLive), ConfigProvider.ConfigProvider, npm);
}

function releaseRegistryFor({ releaseRegistryUrl, runningVersion }: RegistryOptions): Layer.Layer<Registry> {
  return Layer.effectContext(
    Effect.gen(function* readTestRegistry() {
      const fake = yield* fakeFrom(runningVersion ?? RunningVersion.defaultValue());
      const real = yield* registryAt(releaseRegistryUrl ?? null);
      return Context.merge(fake, real);
    }),
  );
}

export {
  type Registry,
  type RegistryOptions,
  ReleaseRegistryFake,
  type ReleaseRegistryFakeService,
  releaseRegistryFor,
};
