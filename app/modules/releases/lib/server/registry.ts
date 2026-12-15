import { Context, Effect, Layer, Record, Schema, String as Str } from "effect";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import type { ReleaseTrack } from "../../../presence/index.ts";
import { npmRegistry } from "../../../config/server.ts";
import packageJson from "../../../../../package.json" with { type: "json" };
import { releasePackage } from "../../index.ts";

interface ReleaseRegistryService {
  readonly trackVersion: (track: ReleaseTrack) => Effect.Effect<string, string>;
}

const RunningVersion = Context.Reference<string>("@ai-hero/cookout/releases/lib/server/registry/RunningVersion", {
  defaultValue: () => packageJson.version,
});

class ReleaseRegistry extends Context.Service<ReleaseRegistry, ReleaseRegistryService>()(
  "@ai-hero/cookout/releases/lib/server/registry/ReleaseRegistry",
) {}

const DIST_TAGS = `/-/package/${encodeURIComponent(releasePackage)}/dist-tags`;
const UNREACHABLE = "the npm registry couldn't be reached";
const TRAILING_SLASH = /\/$/v;

const DistTags = Schema.Record(Schema.String, Schema.String);

function versionOn(track: ReleaseTrack): (tags: typeof DistTags.Type) => Effect.Effect<string, string> {
  return (tags) =>
    Effect.mapError(
      Effect.fromOption(Record.get(tags, track)),
      () => `the npm registry has no ${track} version of ${releasePackage}`,
    );
}

function registryOn(registry: string, client: HttpClient.HttpClient): ReleaseRegistryService {
  return {
    trackVersion: (track) =>
      client.get(`${registry}${DIST_TAGS}`).pipe(
        Effect.flatMap(HttpClientResponse.filterStatusOk),
        Effect.flatMap(HttpClientResponse.schemaBodyJson(DistTags)),
        Effect.mapError(() => UNREACHABLE),
        Effect.flatMap(versionOn(track)),
        Effect.provideService(HttpClient.TracerPropagationEnabled, false),
      ),
  };
}

function releaseRegistryAt(registry: string): Layer.Layer<ReleaseRegistry> {
  return Layer.effect(
    ReleaseRegistry,
    Effect.map(HttpClient.HttpClient, (client) => registryOn(registry, client)),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}

const releaseRegistryLive: Layer.Layer<ReleaseRegistry> = Layer.unwrap(
  Effect.map(Effect.orDie(npmRegistry), (registry) => releaseRegistryAt(Str.replace(TRAILING_SLASH, "")(registry))),
);

export { ReleaseRegistry, RunningVersion, releaseRegistryLive };
