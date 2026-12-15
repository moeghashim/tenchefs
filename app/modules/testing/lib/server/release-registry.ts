import { ConfigProvider, Context, Effect, Layer, Record, Ref } from "effect";
import { ReleaseRegistry, RunningVersion, releaseRegistryLive } from "../../../releases/server.ts";
import type { ReleaseTrack } from "../../../presence/index.ts";
import type { Scope } from "effect";

type Published = Readonly<Record<string, string>> | { readonly failing: true };

interface ReleaseRegistryFakeService {
  readonly publish: (track: ReleaseTrack, version: string) => Effect.Effect<void>;
  readonly fail: Effect.Effect<void>;
  readonly reads: Effect.Effect<number>;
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

const fakeFrom = Effect.gen(function* startReleaseRegistryFake() {
  const published = yield* Ref.make<Published>({});
  const reads = yield* Ref.make(NO_READS);
  const registry = ReleaseRegistry.of({
    trackVersion: (track) =>
      Effect.andThen(
        Ref.update(reads, (count) => count + A_READ),
        Effect.flatMap(Ref.get(published), (tracks) => versionOn(tracks, track)),
      ),
  });
  const fake = ReleaseRegistryFake.of({
    fail: Ref.set(published, FAILING),
    publish: (track, version) => Ref.update(published, (tracks) => ({ ...tracks, [track]: version })),
    reads: Ref.get(reads),
  });
  return Context.make(ReleaseRegistry, registry).pipe(Context.add(ReleaseRegistryFake, fake));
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
      const fake = yield* fakeFrom;
      const real = yield* registryAt(releaseRegistryUrl ?? null);
      const running = Context.make(RunningVersion, runningVersion ?? RunningVersion.defaultValue());
      return Context.merge(Context.merge(fake, real), running);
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
