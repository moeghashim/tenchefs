import { Context, DateTime, Effect } from "effect";
import type { HealthResponse } from "../../index.ts";
import { Storage } from "../../../storage/server.ts";
import type { StorageUnavailable } from "../../../storage/server.ts";
import { isoTimeOf } from "../../../time/server.ts";
import packageJson from "../../../../../package.json" with { type: "json" };

const RunningVersion = Context.Reference<string>("@ai-hero/cookout/releases/lib/server/registry/RunningVersion", {
  defaultValue: () => packageJson.version,
});

const healthAnswer: Effect.Effect<HealthResponse, StorageUnavailable, Storage> = Effect.gen(function* checkHealth() {
  const storage = yield* Storage;
  yield* storage.checkHealth();
  const now = yield* DateTime.now;
  const version = yield* RunningVersion;
  return { status: "ok", time: isoTimeOf(now), version };
});

export { RunningVersion, healthAnswer };
