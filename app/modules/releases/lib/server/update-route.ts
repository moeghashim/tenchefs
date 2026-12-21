import { installedOrRefuse, newerOrRefuse, notStarted } from "./update-refusals.ts";
import { BoardUpdateResponseSchema } from "../../../inbox/server.ts";
import { BoardUpdates } from "./board-updates.ts";
import type { Caller } from "../../../identities/server.ts";
import { Effect } from "effect";
import { HttpServerResponse } from "effect/http";
import type { ReleaseRegistry } from "./registry.ts";
import type { Route } from "../../../http/server.ts";
import { boardUpdatePath } from "../../../inbox/client.ts";
import { requireAdmin } from "../../../identities/server.ts";
import { updateCommand } from "../../index.ts";

const ACCEPTED = 202;

const boardUpdateRoute: Route<Caller | ReleaseRegistry> = {
  handle: () =>
    Effect.gen(function* updateBoard() {
      yield* requireAdmin;
      yield* installedOrRefuse;
      const update = yield* newerOrRefuse;
      const updates = yield* BoardUpdates;
      yield* Effect.mapError(updates.start(update.version), notStarted);
      yield* Effect.logInfo(`Updating the board to ${update.version}: ${updateCommand(update.version)}`);
      return yield* HttpServerResponse.schemaJson(BoardUpdateResponseSchema)(update, { status: ACCEPTED });
    }),
  method: "POST",
  path: boardUpdatePath,
};

const boardUpdateRoutes: readonly Route<Caller | ReleaseRegistry>[] = [boardUpdateRoute];

export { boardUpdateRoutes };
