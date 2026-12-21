import { Context, Effect, Function as Fn } from "effect";
import type { Option } from "effect";
import type { UpdateFailure } from "../../../presence/index.ts";

interface FailedUpdate {
  readonly version: string;
  readonly failed: UpdateFailure;
}

interface BoardUpdatesService {
  readonly start: (version: string) => Effect.Effect<void, string>;
  readonly takeFailure: Effect.Effect<Option.Option<FailedUpdate>>;
}

const NOT_INSTALLED = "this board wasn't installed with cookout board install";

const notInstalled: BoardUpdatesService = {
  start: Fn.constant(Effect.fail(NOT_INSTALLED)),
  takeFailure: Effect.succeedNone,
};

const BoardUpdates = Context.Reference<BoardUpdatesService>(
  "@ai-hero/cookout/releases/lib/server/board-updates/BoardUpdates",
  { defaultValue: () => notInstalled },
);

export { BoardUpdates, type FailedUpdate };
