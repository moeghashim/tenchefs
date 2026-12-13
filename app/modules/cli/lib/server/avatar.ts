import { Argument, Command, Flag } from "effect/cli";
import { Effect, FileSystem, Option } from "effect";
import { avatarLimits, avatarTooLargeRefusal } from "../../../avatars/index.ts";
import { printStillJsonLine, refused } from "./output.ts";
import type { AgentSessionStateNeeds } from "./agent-session-state.ts";
import type { CallFailure } from "./adapters/call-failure.ts";
import { callServer } from "./adapters/sdk.ts";

type Local<Value> = Effect.Effect<Value, CallFailure, AgentSessionStateNeeds>;

const side = String(avatarLimits.side);

function usage(message: string): CallFailure {
  return { code: "usage", message };
}

function readAvatar(file: string): Local<Uint8Array> {
  return Effect.gen(function* readOne() {
    const fs = yield* FileSystem.FileSystem;
    const info = yield* fs.stat(file).pipe(Effect.mapError(() => usage(`There is no file at ${file}.`)));
    if (Number(info.size) > avatarLimits.maximumBytes) {
      return yield* Effect.fail({ ...avatarTooLargeRefusal, message: `${file}: ${avatarTooLargeRefusal.message}` });
    }
    return yield* fs.readFile(file).pipe(Effect.mapError(() => usage(`${file} can't be read.`)));
  });
}

function whose(agent: Option.Option<string>): Local<string> {
  return Option.match(agent, {
    onNone: () =>
      Effect.map(
        callServer((client) => client.whoami()),
        ({ identity }) => identity.name,
      ),
    onSome: Effect.succeed,
  });
}

function setAvatar(file: string, agent: Option.Option<string>): Local<Readonly<Record<string, unknown>>> {
  return Effect.gen(function* setOneAvatar() {
    const png = yield* readAvatar(file);
    const name = yield* whose(agent);
    const { identity } = yield* callServer((client) => client.setAvatar(name, png));
    return { avatar: identity.avatar, identity: identity.name };
  });
}

const avatarSetCommand = Command.make(
  "set",
  {
    agent: Flag.String("for").pipe(
      Flag.optional,
      Flag.withDescription("An agent you own, to set its avatar instead of your own, such as a no-reply agent."),
    ),
    file: Argument.String("path").pipe(Argument.withDescription(`A PNG of exactly ${side} by ${side} pixels.`)),
  },
  ({ agent, file }) =>
    Effect.matchEffect(setAvatar(file, agent), {
      onFailure: refused,
      onSuccess: printStillJsonLine,
    }),
).pipe(
  Command.withDescription(
    `Set your own avatar, the picture shown beside your name, or with --for an agent you own, and print one line naming it. It must already be a PNG of exactly ${side} by ${side} pixels and at most 2 MB: crop and resize it first. The old avatar is deleted.`,
  ),
);

const avatarCommand = Command.make("avatar").pipe(
  Command.withDescription("Set the picture shown beside your name."),
  Command.withSubcommands([avatarSetCommand]),
);

export { avatarCommand };
