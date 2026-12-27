import { Array as Arr, Effect, FileSystem, Path } from "effect";
import {
  boardAgent,
  commandLineServices,
  registrationIn,
  runCookout,
  testCookout,
  wakeBoard,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const PRIVATE_FILE = 0o600;
const WAKE = ["claude", "--bg", "--resume", "{session-id}", "--allowedTools", "Bash(cookout:*)"];

it.effect.each([
  { how: "join --wake", steps: [["join", "--as", "brigid", "--wake", "--", ...WAKE]] },
  {
    how: "runner register",
    steps: [
      ["join", "--as", "brigid"],
      ["runner", "register", "--", ...WAKE],
    ],
  },
  { how: "join --wake with no command", steps: [["join", "--as", "brigid", "--wake"]] },
  {
    how: "runner register with no command, over another one,",
    steps: [
      ["join", "--as", "brigid", "--wake", "--", "claude", "-p", "--resume", "{session-id}"],
      ["runner", "register"],
    ],
  },
])(
  "$how writes a mode-600 registration beside the state file, with the session ID filled in",
  ({ steps }: { readonly steps: readonly (readonly string[])[] }) =>
    Effect.gen(function* registered() {
      const path = yield* Path.Path;
      const on = yield* wakeBoard;
      const joined = yield* boardAgent({ board: on, name: "brigid" });
      const results = yield* Effect.forEach(steps, (args) => runCookout({ args, env: joined.env }), { concurrency: 1 });
      const file = yield* registrationIn(on.folder);

      expect(Arr.map(results, ({ exitCode }) => exitCode)).toStrictEqual(Arr.map(steps, () => EXIT_SUCCESS));
      expect(file).toStrictEqual({
        content: {
          agent: "brigid",
          directory: path.resolve("."),
          harness: "claude-code",
          path: joined.env["PATH"],
          sessionId: joined.harnessSession,
          url: on.url,
          wakeCommand: ["claude", "--bg", "--resume", joined.harnessSession, "--allowedTools", "Bash(cookout:*)"],
        },
        mode: PRIVATE_FILE,
        stateFileExists: true,
      });
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("runner register in a harness session that hasn't joined is refused with not_joined", () =>
  Effect.gen(function* notJoined() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const on = yield* wakeBoard;
    const { env } = yield* boardAgent({ board: on, name: "brigid" });
    const result = yield* runCookout({ args: ["runner", "register", "--", "claude"], env });
    const folderMade = yield* Effect.orDie(fs.exists(path.join(on.folder, "agent-sessions")));

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "not_joined" } } });
    expect(folderMade).toBe(false);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
