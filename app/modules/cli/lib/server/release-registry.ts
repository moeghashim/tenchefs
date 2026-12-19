import { Context, Duration, Effect, Option, Schema } from "effect";
import type { CallFailure } from "./adapters/call-failure.ts";
import { npmRegistry } from "../../../config/server.ts";
import { request } from "../../../http/client.ts";

type ReleaseTrack = "latest" | "next";

const PACKAGE = "@ai-hero/cookout";
const DIST_TAGS = "/-/package/@ai-hero%2Fcookout/dist-tags";
const WAIT_SECONDS = 5;
const isTags = Schema.is(Schema.Record(Schema.String, Schema.String));

function unreachable(why: string): CallFailure {
  return { code: "unreachable", message: `cannot read the Release tracks of ${PACKAGE} from npm: ${why}` };
}

function failedWith(caught: unknown): CallFailure {
  return unreachable(String(caught));
}

function newestVersion(track: ReleaseTrack): Effect.Effect<string, CallFailure> {
  return Effect.gen(function* readTrack() {
    const registry = yield* Effect.mapError(npmRegistry, failedWith);
    const { json, status } = yield* Effect.tryPromise({
      catch: failedWith,
      try: () => request({ baseUrl: registry, method: "GET", path: DIST_TAGS }),
    }).pipe(
      Effect.timeoutOrElse({
        duration: Duration.seconds(WAIT_SECONDS),
        orElse: () => Effect.fail(unreachable(`no answer in ${String(WAIT_SECONDS)} s`)),
      }),
    );
    const version = Option.flatMap(Option.liftPredicate(json, isTags), (tags) => Option.fromNullishOr(tags[track]));
    return yield* Effect.mapError(Effect.fromOption(version), () =>
      unreachable(`${registry} answered ${String(status)} with no ${track} version`),
    );
  });
}

const UpdateNotices = Context.Reference<boolean>("cookout/cli/UpdateNotices", { defaultValue: () => true });

export { PACKAGE, type ReleaseTrack, UpdateNotices, newestVersion };
