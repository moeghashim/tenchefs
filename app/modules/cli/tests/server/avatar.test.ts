import type { CliResult, CommandLineNeeds, TestCookoutService } from "../../../testing/server.ts";
import { Effect, FileSystem, Path, pipe } from "effect";
import {
  TestCookout,
  answer,
  commandLineServices,
  freshStateFolder,
  runCookout,
  testCookout,
} from "../../../testing/server.ts";
import { avatarPng, hillsPng } from "../../../testing/index.ts";
import { expect, it } from "@effect/vitest";
import type { Scope } from "effect";

const ONE_AT_A_TIME = { concurrency: 1 } as const;
const FAILED = 1;
const OVER_MAXIMUM_BYTES = 2_000_001;

interface Desk {
  readonly env: Readonly<Record<string, string>>;
  readonly folder: string;
}

function desk(cookout: TestCookoutService): Effect.Effect<Desk, never, CommandLineNeeds | Scope.Scope> {
  return Effect.gen(function* deskWithImages() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* cookout.createIdentity("ada", { kind: "human" });
    const aide = yield* cookout.createIdentity("todo-bot", { owner: "ada" });
    const folder = yield* freshStateFolder;
    yield* Effect.orDie(fs.writeFile(path.join(folder, "me.png"), avatarPng()));
    yield* Effect.orDie(fs.writeFile(path.join(folder, "hills.png"), hillsPng()));
    yield* Effect.orDie(fs.writeFileString(path.join(folder, "big.png"), ""));
    yield* Effect.orDie(fs.truncate(path.join(folder, "big.png"), OVER_MAXIMUM_BYTES));
    return { env: { COOKOUT_STATE_DIR: folder, COOKOUT_TOKEN: aide.token, COOKOUT_URL: cookout.url }, folder };
  });
}

function runAll(
  env: Readonly<Record<string, string>>,
  commandLines: readonly (readonly string[])[],
): Effect.Effect<readonly CliResult[], never, CommandLineNeeds> {
  return pipe(
    commandLines,
    Effect.forEach((args) => runCookout({ args, env }), ONE_AT_A_TIME),
  );
}

it.effect("cookout avatar set sets the caller's own avatar and prints one line naming it", () =>
  Effect.gen(function* setOwn() {
    const cookout = yield* TestCookout;
    const { env, folder } = yield* desk(cookout);
    const [set] = yield* runAll(env, [["avatar", "set", `${folder}/me.png`]]);
    const { identity } = yield* answer(() => cookout.client.getIdentity("todo-bot"));

    expect(set).toMatchObject({
      exitCode: 0,
      stdoutJson: { avatar: identity.avatar, identity: "todo-bot" },
    });
    expect(identity).toHaveProperty("avatar.id", expect.any(String));
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect(
  "cookout avatar set refuses a missing file and one over 2 MB before sending, and passes on the server's",
  () =>
    Effect.gen(function* refusedLocally() {
      const cookout = yield* TestCookout;
      const { env, folder } = yield* desk(cookout);
      const results = yield* runAll(env, [
        ["avatar", "set", `${folder}/nope.png`],
        ["avatar", "set", `${folder}/big.png`],
        ["avatar", "set", `${folder}/hills.png`],
      ]);
      const { identity } = yield* answer(() => cookout.client.getIdentity("todo-bot"));

      expect(results).toMatchObject([
        { exitCode: FAILED, stderrJson: { error: { code: "usage" } } },
        { exitCode: FAILED, stderrJson: { error: { code: "avatar_too_large" } } },
        { exitCode: FAILED, stderrJson: { error: { code: "avatar_wrong_size" } } },
      ]);
      expect(identity).not.toHaveProperty("avatar");
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

function setForGithub(file: string): readonly string[] {
  return ["avatar", "set", file, "--for", "github"];
}

function avatarFile(): Effect.Effect<string, never, CommandLineNeeds | Scope.Scope> {
  return Effect.gen(function* writeAvatarFile() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const folder = yield* freshStateFolder;
    const file = path.join(folder, "me.png");
    yield* Effect.orDie(fs.writeFile(file, avatarPng()));
    return file;
  });
}

interface Owners {
  readonly asOwner: Readonly<Record<string, string>>;
  readonly asOther: Readonly<Record<string, string>>;
  readonly file: string;
}

function noReplyAgentOfMatt(cookout: TestCookoutService): Effect.Effect<Owners, never, CommandLineNeeds | Scope.Scope> {
  return Effect.gen(function* makeNoReplyAgent() {
    const matt = yield* cookout.createIdentity("matt", { kind: "human" });
    const grace = yield* cookout.createIdentity("grace", { kind: "human" });
    yield* cookout.createIdentity("github", { owner: "matt" });
    const asOwner = { COOKOUT_TOKEN: matt.token, COOKOUT_URL: cookout.url };
    yield* runCookout({ args: ["identity", "no-reply", "github"], env: asOwner });
    const file = yield* avatarFile();
    return { asOther: { ...asOwner, COOKOUT_TOKEN: grace.token }, asOwner, file };
  });
}

it.effect(
  "cookout avatar set --for sets the owner's no-reply agent's avatar, and refuses another human with not_owner",
  () =>
    Effect.gen(function* setForAgent() {
      const cookout = yield* TestCookout;
      const { asOther, asOwner, file } = yield* noReplyAgentOfMatt(cookout);
      const refused = yield* runCookout({ args: setForGithub(file), env: asOther });
      const set = yield* runCookout({ args: setForGithub(file), env: asOwner });
      const { identity } = yield* answer(() => cookout.client.getIdentity("github"));
      const { identity: owner } = yield* answer(() => cookout.client.getIdentity("matt"));

      expect(refused).toMatchObject({ exitCode: FAILED, stderrJson: { error: { code: "not_owner" } } });
      expect(set).toMatchObject({ exitCode: 0, stdoutJson: { avatar: identity.avatar, identity: "github" } });
      expect(identity).toHaveProperty("avatar.id", expect.any(String));
      expect([identity, "avatar" in owner]).toMatchObject([{ noReply: true }, false]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
