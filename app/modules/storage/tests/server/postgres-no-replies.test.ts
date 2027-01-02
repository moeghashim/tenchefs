import { DateTime, Effect, String as Str } from "effect";
import {
  downgradePostgres,
  emptyPostgresDatabase,
  identityFixture,
  openStore,
  testSecretsCipher,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Storage } from "../../server.ts";
import { UNDO_MOVING_OVER } from "./moving-over-undo.ts";
import { isoTimeOf } from "../../../time/server.ts";
import { postgresStorage } from "../../server.ts";
import { tokenHash } from "../../../identities/index.ts";

const HASH_LENGTH = 64;
const ada = identityFixture("ada", { kind: "human" });
const github = identityFixture("github", { owner: "ada" });
const hashA = tokenHash(Str.repeat(HASH_LENGTH)("a"));
const hashB = tokenHash(Str.repeat(HASH_LENGTH)("b"));
const BEFORE_NO_REPLIES = [
  ...UNDO_MOVING_OVER,
  "DROP TABLE setup_links",
  "ALTER TABLE offline_alerts DROP COLUMN acted_on_agent",
  "ALTER TABLE identities DROP COLUMN feeder",
  "UPDATE schema_version SET version = version - 17",
];

it.effect(
  "an agent stored on Postgres before the no-reply flag isn't no-reply after the upgrade, and can be made so",
  () =>
    Effect.scoped(
      Effect.gen(function* upgradeNoReplies() {
        const url = yield* emptyPostgresDatabase;
        const first = yield* openStore(postgresStorage({ cipher: testSecretsCipher, url }));
        yield* Effect.all(
          [first.storage.createIdentity(ada, hashA), first.storage.createIdentity(github, hashB), first.close],
          { concurrency: 1 },
        );
        yield* downgradePostgres({ statements: BEFORE_NO_REPLIES, url });
        const second = yield* openStore(postgresStorage({ cipher: testSecretsCipher, url }));
        const found = yield* second.storage.findIdentityByName(github.name);
        const made = yield* second.storage.setNoReply(github.name, true);
        yield* second.close;

        expect([found, made]).toStrictEqual([github, { identity: { ...github, noReply: true }, status: "set" }]);
      }),
    ),
);

const BEFORE_RENAME = [
  "ALTER TABLE identities DROP COLUMN language",
  "ALTER TABLE offline_alerts DROP COLUMN recovery",
  "ALTER TABLE attachments DROP COLUMN media_type",
  "DROP TABLE section_channels, sections",
  "ALTER TABLE offline_alerts DROP COLUMN update_failed",
  "ALTER TABLE offline_alerts DROP CONSTRAINT offline_alerts_one_kind",
  "ALTER TABLE offline_alerts DROP COLUMN update_version, DROP COLUMN update_running, DROP COLUMN update_track",
  `ALTER TABLE offline_alerts ADD CONSTRAINT offline_alerts_one_kind
     CHECK ((agent_name IS NULL) = (login_kind IS NOT NULL))`,
  "ALTER TABLE messages DROP COLUMN role_mentions",
  "DROP TABLE role_members, roles",
  "ALTER TABLE identities RENAME COLUMN no_reply TO feeder",
  "UPDATE schema_version SET version = version - 9",
];

it.effect("an agent that was a feeder on Postgres before the rename is no-reply after it, and the others aren't", () =>
  Effect.scoped(
    Effect.gen(function* renamePostgres() {
      const url = yield* emptyPostgresDatabase;
      const first = yield* openStore(postgresStorage({ cipher: testSecretsCipher, url }));
      yield* Effect.all(
        [
          first.storage.createIdentity(ada, hashA),
          first.storage.createIdentity(github, hashB),
          first.storage.setNoReply(github.name, true),
          first.close,
        ],
        { concurrency: 1 },
      );
      yield* downgradePostgres({ statements: BEFORE_RENAME, url });
      const second = yield* openStore(postgresStorage({ cipher: testSecretsCipher, url }));
      const found = yield* Effect.all(
        [second.storage.findIdentityByName(github.name), second.storage.findIdentityByName(ada.name)],
        {
          concurrency: 1,
        },
      );
      yield* second.close;

      expect(found).toStrictEqual([{ ...github, noReply: true }, ada]);
    }),
  ),
);

const BEFORE_SETUP_LINKS = [
  ...UNDO_MOVING_OVER,
  "DROP TABLE setup_links",
  "UPDATE schema_version SET version = version - 15",
];
const grace = identityFixture("grace", { admin: true, kind: "human" });
const setupLinkHash = tokenHash("hash:setup");

type Store = Storage["Service"];

function setUpWith(storage: Store): ReturnType<Store["redeemSetupLink"]> {
  return Effect.gen(function* setUp() {
    const today = yield* DateTime.now;
    const now = isoTimeOf(today);
    const expiresAt = isoTimeOf(DateTime.add(today, { days: 1 }));
    yield* storage.replaceSetupLink({ createdAt: now, expiresAt, linkHash: setupLinkHash });
    return yield* storage.redeemSetupLink({
      admin: grace,
      credentialHash: tokenHash("hash:grace-session"),
      host: "Firefox on macOS",
      linkHash: setupLinkHash,
      now,
    });
  });
}

it.effect(
  "an agent stored on Postgres before setup links is kept, and the store with no admin takes a setup link",
  () =>
    Effect.scoped(
      Effect.gen(function* upgradeSetupLinks() {
        const url = yield* emptyPostgresDatabase;
        const first = yield* openStore(postgresStorage({ cipher: testSecretsCipher, url }));
        yield* Effect.all(
          [first.storage.createIdentity(ada, hashA), first.storage.createIdentity(github, hashB), first.close],
          { concurrency: 1 },
        );
        yield* downgradePostgres({ statements: BEFORE_SETUP_LINKS, url });
        const second = yield* openStore(postgresStorage({ cipher: testSecretsCipher, url }));
        const redeemed = yield* setUpWith(second.storage);
        const found = yield* second.storage.findIdentityByName(github.name);
        yield* second.close;

        expect([found, redeemed.status]).toStrictEqual([github, "redeemed"]);
      }),
    ),
);
