import { Array as Arr, Effect, FileSystem, Option } from "effect";
import type { AttachmentId, CookoutClient, Message } from "../../../sdk/index.ts";
import type { CliResult, CommandLineNeeds, ServeProcess } from "../../../testing/server.ts";
import {
  TestCookout,
  answer,
  commandLineServices,
  freshDatabasePath,
  runCookout,
  startServe,
  testCookout,
} from "../../../testing/server.ts";
import { avatarPng, testClient } from "../../../testing/index.ts";
import { expect, it } from "@effect/vitest";
import { NodeServices } from "@effect/platform-node";
import type { Scope } from "effect";
import { firstAdminName } from "../../../identities/index.ts";
import { secretsLive } from "../../../secrets/server.ts";

const SMALL = 3;
const MIDDLE = 5;
const BIG = 8;
const FILL = 1;
const AVATAR_SIZE = avatarPng().length;
type Needs = CommandLineNeeds | Scope.Scope;

interface Board {
  readonly admin: CookoutClient;
  readonly avatar: string;
  readonly folder: string;
  readonly gone: Message;
  readonly grill: Message;
  readonly lounge: Message;
  readonly server: ServeProcess;
}

interface Posting {
  readonly channel: string;
  readonly name: string;
  readonly size: number;
}

function posted(admin: CookoutClient, { channel, name, size }: Posting): Effect.Effect<Message> {
  const attachments = [{ bytes: new Uint8Array(size).fill(FILL), name }];
  return Effect.map(
    answer(() => admin.createMessage({ attachments, channel, text: name })),
    ({ message }) => message,
  );
}

function listed({ attachments = [], channel, id: message }: Message): readonly unknown[] {
  return Arr.map(attachments, ({ id, name, size }) => ({ channel, id, message, name, size }));
}

function keyOf({ attachments = [] }: Message): AttachmentId {
  return Option.getOrThrow(Arr.head(attachments)).id;
}

type Messages = Pick<Board, "gone" | "grill" | "lounge">;

function messagesOn(admin: CookoutClient): Effect.Effect<Messages> {
  return Effect.gen(function* postMessages() {
    yield* answer(() => admin.createChannel({ name: "grill" }));
    yield* answer(() => admin.createChannel({ name: "lounge" }));
    const grill = yield* posted(admin, { channel: "grill", name: "small.bin", size: SMALL });
    const lounge = yield* posted(admin, { channel: "lounge", name: "big.bin", size: BIG });
    const gone = yield* posted(admin, { channel: "lounge", name: "gone.bin", size: MIDDLE });
    yield* answer(() => admin.deleteMessage(gone.id));
    return { gone, grill, lounge };
  });
}

const board: Effect.Effect<Board, never, Needs> = Effect.gen(function* postOnBoard() {
  const database = yield* freshDatabasePath;
  const folder = `${database}-elsewhere`;
  const server = yield* startServe({ database, env: { COOKOUT_ASSETS_DIR: folder } });
  const admin = testClient({ env: {}, token: server.adminSession, url: server.url });
  const messages = yield* messagesOn(admin);
  const { identity } = yield* answer(() => admin.setAvatar(firstAdminName, avatarPng()));
  const avatar = Option.getOrThrow(Option.fromNullishOr(identity.avatar)).id;
  return { ...messages, admin, avatar, folder, server };
});

function assetStore(
  { server }: Pick<Board, "server">,
  verb: "check" | "usage",
): Effect.Effect<CliResult, never, Needs> {
  const env = { COOKOUT_TOKEN: server.adminSession, COOKOUT_URL: server.url };
  return runCookout({ args: ["asset-store", verb], env });
}

it.effect(
  "cookout asset-store check lists the attachments and avatars whose bytes are gone, and what nothing names, a deleted message's attachment included",
  () =>
    Effect.gen(function* checkOnDisk() {
      const fs = yield* FileSystem.FileSystem;
      const made = yield* board;
      const { avatar, folder, gone, grill } = made;
      const whole = yield* assetStore(made, "check");
      yield* Effect.orDie(fs.remove(`${folder}/${keyOf(grill)}`));
      yield* Effect.orDie(fs.remove(`${folder}/${avatar}`));
      yield* Effect.orDie(fs.writeFile(`${folder}/old-avatar`, new Uint8Array(SMALL)));
      const { exitCode, stdoutJson } = yield* assetStore(made, "check");

      expect(whole.stdoutJson).toStrictEqual({
        missing: { attachments: [], avatars: [], count: 0 },
        unreferenced: { attachments: listed(gone), count: 1, others: [] },
      });
      expect({ exitCode, stdoutJson }).toStrictEqual({
        exitCode: 0,
        stdoutJson: {
          missing: { attachments: listed(grill), avatars: [{ id: avatar, identity: firstAdminName }], count: 2 },
          unreferenced: { attachments: listed(gone), count: 2, others: [{ key: "old-avatar", size: SMALL }] },
        },
      });
    }).pipe(Effect.provide([NodeServices.layer, secretsLive])),
);

it.effect(
  "cookout asset-store check keeps a deleted channel's attachments out of the unreferenced, as a restore needs them",
  () =>
    Effect.gen(function* checkDeletedChannel() {
      const made = yield* board;
      yield* answer(() => made.admin.deleteChannel("grill"));
      const { stdoutJson } = yield* assetStore(made, "check");

      expect(stdoutJson).toMatchObject({ missing: { count: 0 }, unreferenced: { count: 1 } });
    }).pipe(Effect.provide([NodeServices.layer, secretsLive])),
);

it.effect(
  "cookout asset-store usage prints the total size, each channel's, the avatars', the unreferenced and the largest attachments",
  () =>
    Effect.gen(function* usageOnDisk() {
      const made = yield* board;
      const { exitCode, stdoutJson } = yield* assetStore(made, "usage");

      expect({ exitCode, stdoutJson }).toStrictEqual({
        exitCode: 0,
        stdoutJson: {
          avatars: { count: 1, size: AVATAR_SIZE },
          channels: [
            { channel: "lounge", count: 1, size: BIG },
            { channel: "grill", count: 1, size: SMALL },
          ],
          largest: [...listed(made.lounge), ...listed(made.grill)],
          total: { count: 4, size: AVATAR_SIZE + BIG + MIDDLE + SMALL },
          unreferenced: { count: 1, size: MIDDLE },
        },
      });
    }).pipe(Effect.provide([NodeServices.layer, secretsLive])),
);

it.effect.each(["check", "usage"] as const)("cookout asset-store %s is refused for anyone but an admin", (verb) =>
  Effect.gen(function* notAdmin() {
    const cookout = yield* TestCookout;
    const bob = yield* cookout.createIdentity("bob", { kind: "human" });
    const env = { COOKOUT_TOKEN: bob.token, COOKOUT_URL: cookout.url };
    const refused = yield* runCookout({ args: ["asset-store", verb], env });

    expect(refused).toMatchObject({ exitCode: 1, stderrJson: { error: { code: "admin_only" } }, stdout: "" });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
