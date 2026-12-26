import type { CookoutClient, CookoutEvent, EventStream, RoleDeletedEvent, RoleEvent } from "../../index.ts";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import type { Scope } from "effect";

const HUMAN = { kind: "human" } as const;
const CREATED_BY_ADMIN = { createdBy: "admin" } as const;
const FORBIDDEN = 403;
const CONFLICT = 409;
const NOT_FOUND = 404;
const ONE_AT_A_TIME = { concurrency: 1 } as const;

type RoleChange = RoleEvent | RoleDeletedEvent;

function watching(client: CookoutClient): Effect.Effect<AsyncIterator<CookoutEvent>, never, Scope.Scope> {
  return Effect.map(
    Effect.acquireRelease(
      answer(() => client.watch()),
      (events: EventStream) => answer(() => events.close()),
    ),
    (events) => events[Symbol.asyncIterator](),
  );
}

function isRoleChange(heard: Readonly<IteratorResult<CookoutEvent>>): boolean {
  return heard.done === true || heard.value.type === "role" || heard.value.type === "role-deleted";
}

function nextRoleChange(events: Readonly<AsyncIterator<CookoutEvent>>): Effect.Effect<RoleChange | null> {
  return Effect.map(
    Effect.repeat(
      answer(() => events.next()),
      { until: isRoleChange },
    ),
    (heard: Readonly<IteratorResult<CookoutEvent>>) => {
      if (heard.done === true || (heard.value.type !== "role" && heard.value.type !== "role-deleted")) {
        return null;
      }
      return heard.value;
    },
  );
}

it.effect("an admin creates a role and adds and removes members, who are listed sorted", () =>
  Effect.gen(function* adminMembers() {
    const cookout = yield* TestCookout;
    yield* cookout.createIdentity("ada", HUMAN);
    yield* cookout.createIdentity("reviewer");
    const created = yield* answer(() => cookout.client.createRole({ name: "proposal-reviewers" }));
    yield* answer(() => cookout.client.addRoleMember("proposal-reviewers", "reviewer"));
    const added = yield* answer(() => cookout.client.addRoleMember("proposal-reviewers", "ada"));
    const removed = yield* answer(() => cookout.client.removeRoleMember("proposal-reviewers", "reviewer"));

    expect(created).toMatchObject({ role: { ...CREATED_BY_ADMIN, members: [], name: "proposal-reviewers" } });
    expect(added.role.members).toStrictEqual(["ada", "reviewer"]);
    expect(removed.role.members).toStrictEqual(["ada"]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("an admin renames and deletes a role, and anyone reads it", () =>
  Effect.gen(function* adminRenames() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", HUMAN);
    yield* answer(() => cookout.client.createRole({ name: "proposal-reviewers" }));
    const renamed = yield* answer(() => cookout.client.renameRole("proposal-reviewers", { name: "reviewers" }));
    const read = yield* Effect.all(
      [answer(() => ada.client.listRoles()), answer(() => ada.client.getRole("reviewers"))],
      ONE_AT_A_TIME,
    );
    const [deleted, { roles }] = yield* Effect.all(
      [answer(() => cookout.client.deleteRole("reviewers")), answer(() => ada.client.listRoles())],
      ONE_AT_A_TIME,
    );

    expect(renamed).toMatchObject({ role: { ...CREATED_BY_ADMIN, members: [], name: "reviewers" } });
    expect(read).toStrictEqual([{ roles: [renamed.role] }, renamed]);
    expect(deleted).toStrictEqual(renamed);
    expect(roles).toStrictEqual([]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a person or an agent who isn't an admin gets 403 changing a role, but can list and get one", () =>
  Effect.gen(function* othersRefused() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", HUMAN);
    const agent = yield* cookout.createIdentity("reviewer");
    yield* answer(() => cookout.client.createRole({ name: "proposal-reviewers" }));
    const refused = yield* Effect.forEach(
      [ada, agent],
      (who) =>
        Effect.all(
          [
            refusal(() => who.client.createRole({ name: "mine" })),
            refusal(() => who.client.renameRole("proposal-reviewers", { name: "ours" })),
            refusal(() => who.client.addRoleMember("proposal-reviewers", "ada")),
            refusal(() => who.client.removeRoleMember("proposal-reviewers", "ada")),
            refusal(() => who.client.deleteRole("proposal-reviewers")),
          ],
          ONE_AT_A_TIME,
        ),
      ONE_AT_A_TIME,
    );
    const read = yield* Effect.forEach(
      [ada, agent],
      (who) =>
        Effect.all(
          [answer(() => who.client.listRoles()), answer(() => who.client.getRole("proposal-reviewers"))],
          ONE_AT_A_TIME,
        ),
      ONE_AT_A_TIME,
    );

    expect(refused.flat()).toMatchObject(Array.from({ length: 10 }, () => ({ code: "admin_only", status: FORBIDDEN })));
    expect(read).toMatchObject([
      [{ roles: [{ members: [], name: "proposal-reviewers" }] }, { role: { name: "proposal-reviewers" } }],
      [{ roles: [{ members: [], name: "proposal-reviewers" }] }, { role: { name: "proposal-reviewers" } }],
    ]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect(
  "a name a role or identity has, my-agents or here, is 409 role_exists for a role and identity_exists for an identity",
  () =>
    Effect.gen(function* sharedNamespace() {
      const cookout = yield* TestCookout;
      yield* cookout.createIdentity("ada", HUMAN);
      yield* answer(() => cookout.client.createRole({ name: "proposal-reviewers" }));
      yield* answer(() => cookout.client.createRole({ name: "reviewers" }));
      const roles = yield* Effect.all(
        [
          refusal(() => cookout.client.createRole({ name: "ada" })),
          refusal(() => cookout.client.createRole({ name: "reviewers" })),
          refusal(() => cookout.client.createRole({ name: "my-agents" })),
          refusal(() => cookout.client.createRole({ name: "here" })),
          refusal(() => cookout.client.renameRole("proposal-reviewers", { name: "ada" })),
          refusal(() => cookout.client.renameRole("proposal-reviewers", { name: "my-agents" })),
        ],
        ONE_AT_A_TIME,
      );
      const identities = yield* Effect.all(
        [
          refusal(() => cookout.client.createIdentity({ kind: "human", name: "proposal-reviewers" })),
          refusal(() => cookout.client.createIdentity({ kind: "human", name: "my-agents" })),
          refusal(() => cookout.client.createIdentity({ kind: "human", name: "here" })),
        ],
        ONE_AT_A_TIME,
      );

      expect(roles).toMatchObject(Array.from({ length: 6 }, () => ({ code: "role_exists", status: CONFLICT })));
      expect(identities).toMatchObject([
        { code: "identity_exists", status: CONFLICT },
        { code: "identity_exists", status: CONFLICT },
        { code: "identity_exists", status: CONFLICT },
      ]);
    }).pipe(Effect.provide(testCookout())),
);

it.effect("an unknown role is 404 role_not_found, and adding an unknown identity is 404 identity_not_found", () =>
  Effect.gen(function* missing() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createRole({ name: "proposal-reviewers" }));
    const refused = yield* Effect.all(
      [
        refusal(() => cookout.client.getRole("nowhere")),
        refusal(() => cookout.client.renameRole("nowhere", { name: "somewhere" })),
        refusal(() => cookout.client.deleteRole("nowhere")),
        refusal(() => cookout.client.addRoleMember("nowhere", "admin")),
        refusal(() => cookout.client.removeRoleMember("nowhere", "admin")),
        refusal(() => cookout.client.addRoleMember("proposal-reviewers", "ghost")),
      ],
      ONE_AT_A_TIME,
    );
    const { role } = yield* answer(() => cookout.client.getRole("proposal-reviewers"));

    expect(refused).toMatchObject([
      ...Array.from({ length: 5 }, () => ({ code: "role_not_found", status: NOT_FOUND })),
      { code: "identity_not_found", status: NOT_FOUND },
    ]);
    expect(role.members).toStrictEqual([]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a name no role could have is 404, and renaming to its own name or removing a non-name changes nothing", () =>
  Effect.gen(function* noChange() {
    const cookout = yield* TestCookout;
    const { role } = yield* answer(() => cookout.client.createRole({ name: "proposal-reviewers" }));
    const refused = yield* refusal(() => cookout.client.getRole("Not_A_Role"));
    const unchanged = yield* Effect.all(
      [
        answer(() => cookout.client.renameRole("proposal-reviewers", { name: "proposal-reviewers" })),
        answer(() => cookout.client.removeRoleMember("proposal-reviewers", "Not_A_Name")),
      ],
      ONE_AT_A_TIME,
    );

    expect(refused).toMatchObject({ code: "role_not_found", status: NOT_FOUND });
    expect(unchanged).toStrictEqual([{ role }, { role }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("each role change reaches another identity's live stream", () =>
  Effect.gen(function* everyChange() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", HUMAN);
    const events = yield* watching(ada.client);
    const heard = yield* Effect.forEach(
      [
        (): Promise<unknown> => cookout.client.createRole({ name: "proposal-reviewers" }),
        (): Promise<unknown> => cookout.client.addRoleMember("proposal-reviewers", "ada"),
        (): Promise<unknown> => cookout.client.renameRole("proposal-reviewers", { name: "reviewers" }),
        (): Promise<unknown> => cookout.client.removeRoleMember("reviewers", "ada"),
        (): Promise<unknown> => cookout.client.deleteRole("reviewers"),
      ],
      (call) => Effect.andThen(answer(call), nextRoleChange(events)),
      ONE_AT_A_TIME,
    );
    const [createdEvent] = heard;

    expect(heard).toMatchObject([
      { role: { members: [], name: "proposal-reviewers" }, type: "role" },
      { role: { members: ["ada"], name: "proposal-reviewers" }, type: "role" },
      { renamedFrom: "proposal-reviewers", role: { members: ["ada"], name: "reviewers" }, type: "role" },
      { role: { members: [], name: "reviewers" }, type: "role" },
      { role: { name: "reviewers" }, type: "role-deleted" },
    ]);
    expect(createdEvent).not.toHaveProperty("renamedFrom");
  }).pipe(Effect.scoped, Effect.provide(testCookout())),
);
