import { Array as Arr, Effect, Option, Predicate, String as Str } from "effect";
import type { Storage, StorageUnavailable } from "../../server.ts";
import { expect, it } from "@effect/vitest";
import {
  fixtureTime,
  identityFixture as identity,
  identityName as nameOf,
  openStore,
  storageLayers,
} from "../../../testing/server.ts";
import type { Layer } from "effect";
import type { RoleName } from "../../../roles/index.ts";
import { isRoleName } from "../../../roles/index.ts";
import { tokenHash } from "../../../identities/index.ts";

const HASH_LENGTH = 64;
const hashA = tokenHash(Str.repeat(HASH_LENGTH)("a"));
const hashB = tokenHash(Str.repeat(HASH_LENGTH)("b"));
const hashC = tokenHash(Str.repeat(HASH_LENGTH)("c"));
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const HUMAN = { kind: "human" } as const;
const ADA = nameOf("ada");
const BOB = nameOf("bob");

function roleName(value: string): RoleName {
  return Option.getOrThrow(Option.liftPredicate(value, isRoleName));
}

const REVIEWERS = roleName("proposal-reviewers");
const NOWHERE = roleName("nowhere");
const reviewers = { createdAt: fixtureTime, createdBy: "ada", name: "proposal-reviewers" };

function newRole(name: string): {
  readonly name: RoleName;
  readonly createdBy: typeof ADA;
  readonly createdAt: typeof fixtureTime;
} {
  return { createdAt: fixtureTime, createdBy: ADA, name: roleName(name) };
}

function seeded<Failure, Needs>(
  layer: Layer.Layer<Storage, Failure, Needs>,
): Effect.Effect<Storage["Service"], Failure | StorageUnavailable, Needs> {
  return Effect.gen(function* seedRoles() {
    const { storage } = yield* openStore(layer);
    yield* storage.createIdentity(identity("ada", HUMAN), hashA);
    yield* storage.createIdentity(identity("bob", HUMAN), hashB);
    yield* storage.createRole(newRole("proposal-reviewers"));
    return storage;
  });
}

it.effect.each(storageLayers)("storage contract ($adapter): a new role has no members", ({ layer }) =>
  Effect.gen(function* newRoleEmpty() {
    const { storage } = yield* openStore(layer);
    yield* storage.createIdentity(identity("ada", HUMAN), hashA);
    const created = yield* storage.createRole(newRole("proposal-reviewers"));
    const found = yield* storage.findRole(REVIEWERS);
    const listed = yield* storage.listRoles;

    expect(created).toBe("created");
    expect(found).toStrictEqual({ ...reviewers, members: [] });
    expect(listed).toStrictEqual([found]);
  }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): members are added once each, sorted, and removed",
  ({ layer }) =>
    Effect.gen(function* members() {
      const storage = yield* seeded(layer);
      yield* storage.addRoleMember(REVIEWERS, BOB);
      yield* storage.addRoleMember(REVIEWERS, BOB);
      const added = yield* storage.addRoleMember(REVIEWERS, ADA);
      const ofBob = yield* storage.listRolesOf(BOB);
      const removed = yield* storage.removeRoleMember(REVIEWERS, ADA);

      expect(added).toStrictEqual({ ...reviewers, members: ["ada", "bob"] });
      expect(ofBob).toStrictEqual(["proposal-reviewers"]);
      expect(removed).toStrictEqual({ ...reviewers, members: ["bob"] });
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a renamed role keeps its members under the new name only",
  ({ layer }) =>
    Effect.gen(function* rename() {
      const storage = yield* seeded(layer);
      yield* storage.addRoleMember(REVIEWERS, BOB);
      const renamed = yield* storage.renameRole(REVIEWERS, roleName("reviewers"));
      const old = yield* storage.findRole(REVIEWERS);
      const listed = yield* storage.listRoles;
      const ofBob = yield* storage.listRolesOf(BOB);

      expect(renamed).toStrictEqual({ ...reviewers, members: ["bob"], name: "reviewers" });
      expect(old).toBeUndefined();
      expect(listed).toStrictEqual([renamed]);
      expect(ofBob).toStrictEqual(["reviewers"]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a deleted role is answered as it was and leaves no memberships",
  ({ layer }) =>
    Effect.gen(function* deleteRole() {
      const storage = yield* seeded(layer);
      yield* storage.addRoleMember(REVIEWERS, BOB);
      const deleted = yield* storage.deleteRole(REVIEWERS);
      const listed = yield* storage.listRoles;
      const ofBob = yield* storage.listRolesOf(BOB);

      expect(deleted).toStrictEqual({ ...reviewers, members: ["bob"] });
      expect([listed, ofBob]).toStrictEqual([[], []]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): changing a missing role changes nothing, and an unknown identity is not added",
  ({ layer }) =>
    Effect.gen(function* missing() {
      const storage = yield* seeded(layer);
      const changed = yield* Effect.all(
        [
          storage.addRoleMember(NOWHERE, ADA),
          storage.removeRoleMember(NOWHERE, ADA),
          storage.renameRole(NOWHERE, roleName("somewhere")),
          storage.deleteRole(NOWHERE),
          storage.findRole(NOWHERE),
        ],
        ONE_AT_A_TIME,
      );
      const unknown = yield* storage.addRoleMember(REVIEWERS, nameOf("ghost"));
      const found = yield* storage.findRole(REVIEWERS);

      expect(Arr.every(changed, Predicate.isUndefined)).toBe(true);
      expect(unknown).toBe("identity_not_found");
      expect(found).toMatchObject({ members: [] });
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a role can't take an identity's or another role's name, my-agents or here",
  ({ layer }) =>
    Effect.gen(function* roleNamespace() {
      const storage = yield* seeded(layer);
      yield* storage.createRole(newRole("reviewers"));
      const refused = yield* Effect.all(
        [
          storage.createRole(newRole("ada")),
          storage.createRole(newRole("proposal-reviewers")),
          storage.createRole(newRole("my-agents")),
          storage.createRole(newRole("here")),
          storage.renameRole(REVIEWERS, roleName("ada")),
          storage.renameRole(REVIEWERS, roleName("reviewers")),
          storage.renameRole(REVIEWERS, roleName("my-agents")),
          storage.renameRole(REVIEWERS, roleName("here")),
        ],
        ONE_AT_A_TIME,
      );
      const listed = yield* storage.listRoles;

      expect(Arr.every(refused, (outcome) => outcome === "name_taken")).toBe(true);
      expect(Arr.map(listed, (role) => role.name)).toStrictEqual(["proposal-reviewers", "reviewers"]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): an identity can't take a role's name, my-agents or here",
  ({ layer }) =>
    Effect.gen(function* identityNamespace() {
      const storage = yield* seeded(layer);
      const refused = yield* Effect.all(
        [
          storage.createIdentity(identity("proposal-reviewers", HUMAN), hashC),
          storage.createIdentity(identity("my-agents", HUMAN), hashC),
          storage.createIdentity(identity("here", HUMAN), hashC),
        ],
        ONE_AT_A_TIME,
      );
      const people = yield* storage.listIdentities();

      expect(refused).toStrictEqual(["name_taken", "name_taken", "name_taken"]);
      expect(Arr.map(people, (person) => person.name)).not.toContain("proposal-reviewers");
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): deleting an identity removes it from every role and clears it as a role's creator",
  ({ layer }) =>
    Effect.gen(function* cascade() {
      const storage = yield* seeded(layer);
      yield* storage.addRoleMember(REVIEWERS, ADA);
      yield* storage.addRoleMember(REVIEWERS, BOB);
      yield* storage.deleteIdentity(ADA);
      const found = yield* storage.findRole(REVIEWERS);
      const ofAda = yield* storage.listRolesOf(ADA);

      expect(found).toStrictEqual({ ...reviewers, createdBy: null, members: ["bob"] });
      expect(ofAda).toStrictEqual([]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): deleting a member who didn't create a role keeps its creator",
  ({ layer }) =>
    Effect.gen(function* memberDeleted() {
      const storage = yield* seeded(layer);
      yield* storage.addRoleMember(REVIEWERS, BOB);
      yield* storage.deleteIdentity(BOB);
      const found = yield* storage.findRole(REVIEWERS);

      expect(found).toStrictEqual({ ...reviewers, members: [] });
    }),
);
