import { Array as Arr, Effect, FileSystem, Option, Path } from "effect";
import type { BoardAgent, WakeBoard } from "./wake-board.ts";
import type { TestCookout, TestIdentity } from "./cookout.ts";
import { WAKE_CHANNEL, boardAgent } from "./wake-board.ts";
import type { CommandLineNeeds } from "./command-line.ts";
import type { FakeWakeSettings } from "./runner.ts";
import type { MessageId } from "../../../messages/index.ts";
import type { Scope } from "effect";
import type { WakeLogLine } from "./wake-runs.ts";
import { answer } from "./calls.ts";
import { fakeWakeCommand } from "./runner.ts";
import { runCookout } from "./command-line.ts";

const SUCCESS = 0;

interface WakingAs {
  readonly name: string;
  readonly on: WakeBoard;
  readonly settings: FakeWakeSettings;
}

interface Registering extends WakingAs {
  readonly joined: BoardAgent;
}

function wakeCommandWithToken({
  joined,
  name,
  on,
  settings,
}: Registering): Effect.Effect<readonly string[], never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* writeTokenFile() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const tokenFile = path.join(on.folder, `${name}.token`);
    yield* Effect.orDie(fs.writeFileString(tokenFile, joined.agent.token));
    return yield* fakeWakeCommand({ ...settings, tokenFile });
  });
}

function succeeded(what: string) {
  return ({ exitCode, stderr }: { readonly exitCode: number; readonly stderr: string }): Effect.Effect<void> => {
    if (exitCode !== SUCCESS) {
      return Effect.die(`${what} exited ${String(exitCode)}: ${stderr}`);
    }
    return Effect.void;
  };
}

function joinWaking({
  command,
  ...waking
}: WakingAs & { readonly command?: readonly string[] | undefined }): Effect.Effect<
  BoardAgent,
  never,
  CommandLineNeeds | TestCookout | Scope.Scope
> {
  return Effect.gen(function* joinAndRegister() {
    const joined = yield* boardAgent({ board: waking.on, name: waking.name });
    const wake = yield* Option.match(Option.fromUndefinedOr(command), {
      onNone: () => wakeCommandWithToken({ ...waking, joined }),
      onSome: Effect.succeed,
    });
    const result = yield* runCookout({ args: ["join", "--as", waking.name, "--wake", "--", ...wake], env: joined.env });
    yield* succeeded("join --wake")(result);
    return joined;
  });
}

function registerWaking(registering: Registering): Effect.Effect<void, never, CommandLineNeeds | Scope.Scope> {
  return Effect.gen(function* registerFakeWakeCommand() {
    const wake = yield* wakeCommandWithToken(registering);
    const result = yield* runCookout({ args: ["runner", "register", "--", ...wake], env: registering.joined.env });
    yield* succeeded("runner register")(result);
  });
}

function mention({ ada, text }: { readonly ada: TestIdentity; readonly text: string }): Effect.Effect<MessageId> {
  return Effect.map(
    answer(() => ada.client.createMessage({ channel: WAKE_CHANNEL, text })),
    ({ message }) => message.id,
  );
}

function replyInThread({
  ada,
  replyTo,
  text,
}: {
  readonly ada: TestIdentity;
  readonly replyTo: MessageId;
  readonly text: string;
}): Effect.Effect<MessageId> {
  return Effect.map(
    answer(() => ada.client.createMessage({ channel: WAKE_CHANNEL, replyTo, text })),
    ({ message }) => message.id,
  );
}

function mentions({
  ada,
  texts,
}: {
  readonly ada: TestIdentity;
  readonly texts: readonly string[];
}): Effect.Effect<readonly MessageId[]> {
  return Effect.forEach(texts, (text) => mention({ ada, text }), { concurrency: 1 });
}

function startsIn(log: readonly WakeLogLine[]): readonly (readonly number[])[] {
  return Arr.map(
    Arr.filter(log, ({ event }) => event === "start"),
    ({ messages }) => messages,
  );
}

function repliesTo({
  ada,
  id,
}: {
  readonly ada: TestIdentity;
  readonly id: MessageId;
}): Effect.Effect<readonly string[]> {
  return Effect.map(
    answer(() => ada.client.getThread(id)),
    ({ replies }) => Arr.map(replies, ({ author, text }) => `${author.name}: ${text}`),
  );
}

export { joinWaking, mention, mentions, registerWaking, repliesTo, replyInThread, startsIn };
