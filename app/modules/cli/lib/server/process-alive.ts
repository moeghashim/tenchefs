import { Effect, Function } from "effect";
import type { FileSystem, Path } from "effect";
import { isThread } from "./processes.ts";

const SIGNAL_CHECK = 0;

function takesSignals(pid: number): Effect.Effect<boolean> {
  return Effect.isSuccess(Effect.try({ catch: Function.constant(pid), try: () => process.kill(pid, SIGNAL_CHECK) }));
}

function isAlive(pid: number): Effect.Effect<boolean, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* isLiveProcess() {
    const answers = yield* takesSignals(pid);
    return answers && !(yield* isThread(String(pid)));
  });
}

export { isAlive };
