import { Array as Arr, Effect, FileSystem, Option, Path, String as Str } from "effect";
import type { CallFailure } from "./adapters/call-failure.ts";
import type { ChildProcessSpawner } from "effect/process";
import { RunnerHost as Host } from "./host.ts";
import { PACKAGE } from "./release-registry.ts";
import { cliError } from "./config-files.ts";
import { finished } from "./service-steps.ts";
import { npmPrefix } from "./npm-folder.ts";

type Needs = ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path;
type Argv = readonly [string, ...string[]];

const EXIT_SUCCESS = 0;
const SCRIPT = 1;

function checkFailed({ detail, version }: { readonly detail: string; readonly version: string }): CallFailure {
  return {
    code: "update_check_failed",
    message: `${PACKAGE}@${version} was installed beside this one, but its cookout --version ${detail}, so this cookout stays as it was.`,
  };
}

function ran(argv: Argv): Effect.Effect<string, CallFailure, ChildProcessSpawner.ChildProcessSpawner> {
  const command = Arr.join(argv, " ");
  return Effect.flatMap(finished(argv), ({ exitCode, stderr }) => {
    if (exitCode === EXIT_SUCCESS) {
      return Effect.succeed(command);
    }
    return Effect.fail<CallFailure>({
      code: "service_command_failed",
      message: `${command} failed: exit code ${String(exitCode)}: ${stderr}`,
    });
  });
}

function realPath(file: string): Effect.Effect<Option.Option<string>, never, FileSystem.FileSystem> {
  return Effect.flatMap(FileSystem.FileSystem, (fs) => Effect.option(fs.realPath(file)));
}

const installedByNpm: Effect.Effect<boolean, CallFailure, Needs> = Effect.gen(function* checkNpmInstall() {
  const path = yield* Path.Path;
  const host = yield* Host;
  const prefix = yield* npmPrefix;
  const script = yield* Effect.flatMap(Effect.succeed(Arr.get(host.cookout, SCRIPT)), (found) =>
    Effect.flatMap(Effect.fromOption(found), realPath).pipe(Effect.orElseSucceed(Option.none)),
  );
  const installed = yield* realPath(path.join(prefix, "lib", "node_modules", PACKAGE));
  if (Option.isNone(script) || Option.isNone(installed)) {
    return false;
  }
  return Str.startsWith(`${installed.value}${path.sep}`)(script.value);
});

function versionSaid(answer: { readonly exitCode: number; readonly stderr: string; readonly stdout: string }) {
  return (version: string): Effect.Effect<void, CallFailure> => {
    const said = Str.trim(answer.stdout);
    if (answer.exitCode !== EXIT_SUCCESS) {
      return Effect.fail(checkFailed({ detail: `exited ${String(answer.exitCode)}: ${answer.stderr}`, version }));
    }
    if (said !== `cookout v${version}`) {
      return Effect.fail(checkFailed({ detail: `printed ${said}`, version }));
    }
    return Effect.void;
  };
}

function checkedBeside(version: string): Effect.Effect<void, CallFailure, Needs> {
  return Effect.scoped(
    Effect.gen(function* installBeside() {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const folder = yield* Effect.mapError(fs.makeTempDirectoryScoped({ prefix: "cookout-update-" }), cliError);
      yield* ran(["npm", "install", "--prefix", folder, `${PACKAGE}@${version}`]);
      const answer = yield* Effect.mapError(
        finished([path.join(folder, "node_modules", ".bin", "cookout"), "--version"]),
        (failed) => checkFailed({ detail: `didn't run (${failed.message})`, version }),
      );
      return yield* versionSaid(answer)(version);
    }),
  );
}

function switchedTo(version: string): Effect.Effect<string, CallFailure, ChildProcessSpawner.ChildProcessSpawner> {
  return ran(["npm", "install", "-g", `${PACKAGE}@${version}`]);
}

export { checkedBeside, installedByNpm, switchedTo };
