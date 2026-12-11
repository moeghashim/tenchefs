import { Effect, Option } from "effect";
import type { FileSystem, Path, Scope } from "effect";
import type { Redeliverers } from "./runner-redeliver.ts";
import type { RunnerLog } from "./runner-log.ts";
import { redeliveryIn } from "./runner-redeliver.ts";
import { runnerLog } from "./runner-log.ts";
import { stateFolderPath } from "./state-folder.ts";

interface RunPlace {
  readonly log: RunnerLog;
  readonly redeliverers: Redeliverers;
  readonly stateFolder: string;
}

function placeIn(stateFolder: string): Effect.Effect<RunPlace, never, FileSystem.FileSystem | Path.Path | Scope.Scope> {
  return Effect.zipWith(runnerLog(stateFolder), redeliveryIn(stateFolder), (log, redeliverers) => ({
    log,
    redeliverers,
    stateFolder,
  }));
}

const runPlace: Effect.Effect<
  Option.Option<RunPlace>,
  never,
  FileSystem.FileSystem | Path.Path | Scope.Scope
> = Effect.flatMap(stateFolderPath, (folder) => Effect.transposeOption(Option.map(folder, placeIn)));

export { type RunPlace, runPlace };
