import { boardInstalled, releaseTrack } from "../../../config/server.ts";
import type { BoardUpdateResponse } from "../../../inbox/client.ts";
import { Effect } from "effect";
import type { Refusal } from "../../../http/index.ts";
import { ReleaseRegistry } from "./registry.ts";
import { RunningVersion } from "../../../http/server.ts";
import { isNewerVersion } from "../../index.ts";

const CONFLICT = 409;
const UNAVAILABLE = 503;

function notStarted(reason: string): Refusal {
  return { code: "update_not_started", message: `The update didn't start: ${reason}.`, status: UNAVAILABLE };
}

const installedOrRefuse: Effect.Effect<void, Refusal> = Effect.flatMap(Effect.orDie(boardInstalled), (installed) => {
  if (installed) {
    return Effect.void;
  }
  return Effect.fail<Refusal>({
    code: "board_not_installed",
    message:
      "This board wasn't installed with cookout board install, so it can't update itself. Update it the way you " +
      "installed it, then restart it.",
    status: CONFLICT,
  });
});

const newerOrRefuse: Effect.Effect<BoardUpdateResponse, Refusal, ReleaseRegistry> = Effect.gen(
  function* readNewerVersion() {
    const registry = yield* ReleaseRegistry;
    const track = yield* Effect.orDie(releaseTrack);
    const running = yield* RunningVersion;
    const version = yield* Effect.mapError(registry.trackVersion(track), notStarted);
    if (!isNewerVersion({ candidate: version, current: running })) {
      return yield* Effect.fail<Refusal>({
        code: "up_to_date",
        message: `The board runs ${running}, and the ${track} track names no newer version.`,
        status: CONFLICT,
      });
    }
    return { running, version };
  },
);

export { installedOrRefuse, newerOrRefuse, notStarted };
