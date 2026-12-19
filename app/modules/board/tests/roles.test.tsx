import type { CookoutClient, CookoutEvent, Identity, Role } from "../../sdk/index.ts";
import { createBoardStore, roleList } from "../index.ts";
import { expect, it, onTestFinished, vi } from "vitest";
import type { BoardStore } from "../index.ts";
import type { HandLive } from "../../testing/web.ts";
import { createCookoutClient } from "../../sdk/index.ts";
import { createLive } from "../../live/index.ts";
import { createTestAgent } from "../../testing/index.ts";
import { handLive } from "../../testing/web.ts";
import { webTestCookout } from "../../../../scripts/web-test-server.ts";

interface Opened {
  readonly store: BoardStore;
  readonly hand: HandLive;
}

interface Crew {
  readonly aide: Identity;
  readonly crew: Role;
  readonly leads: Role;
  readonly workers: Role;
}

function adminClient(): CookoutClient {
  return createCookoutClient({ env: {}, token: webTestCookout().adminSession, url: webTestCookout().url });
}

async function crewOf(prefix: string): Promise<Crew> {
  const { identity } = await createTestAgent({ by: adminClient(), name: `${prefix}-aide`, owner: "admin" });
  await adminClient().createRole({ name: `${prefix}-leads` });
  const leads = await adminClient().addRoleMember(`${prefix}-leads`, identity.name);
  const crew = await adminClient().createRole({ name: `${prefix}-crew` });
  const workers = await adminClient().createRole({ name: `${prefix}-workers` });
  return { aide: identity, crew: crew.role, leads: { ...leads.role, createdBy: identity.name }, workers: workers.role };
}

function clientListing(roles: readonly Role[]): CookoutClient {
  return {
    ...adminClient(),
    listRoles: async () => {
      await Promise.resolve();
      return { roles };
    },
  };
}

async function opened(roles: readonly Role[]): Promise<Opened> {
  const hand = handLive();
  const store = createBoardStore({
    client: clientListing(roles),
    live: createLive(hand.adapter),
    url: webTestCookout().url,
  });
  onTestFinished(store.subscribeShowing("roles")(vi.fn<() => void>()));
  await vi.waitFor(() => {
    expect(roleList(store.snapshot())).toHaveLength(roles.length);
  });
  return { hand, store };
}

interface Sending {
  readonly opened: Opened;
  readonly event: CookoutEvent;
}

function sentTwice({ event, opened: { hand, store } }: Sending): readonly Role[] {
  hand.send(event);
  const after = roleList(store.snapshot());
  hand.send(event);
  return after;
}

function names(store: BoardStore): readonly string[] {
  return roleList(store.snapshot()).map((role) => role.name);
}

it("once the roles slice is read, its selector lists every role by name, and a role event adds or changes one", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { aide, crew, leads, workers } = await crewOf("store-roles-event");
  const shown = await opened([leads, crew]);
  const read = names(shown.store);
  shown.hand.send({ role: workers, type: "role" });
  const changed = { ...crew, members: [aide.name] };
  const after = sentTwice({ event: { role: changed, type: "role" }, opened: shown });
  shown.hand.send({ identity: aide, type: "identity" });

  expect([read, roleList(shown.store.snapshot())]).toStrictEqual([
    [crew.name, leads.name],
    [changed, leads, workers],
  ]);
  expect(roleList(shown.store.snapshot())).toBe(after);
});

it("a renamed role replaces its old name, and a deleted role goes, once", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { crew, leads, workers } = await crewOf("store-roles-renamed");
  const shown = await opened([leads, crew]);
  const { hand, store } = shown;
  const renamed = { ...leads, name: workers.name };
  hand.send({ renamedFrom: leads.name, role: renamed, type: "role" });
  const afterRename = names(store);
  const after = sentTwice({ event: { role: crew, type: "role-deleted" }, opened: shown });

  expect([afterRename, roleList(store.snapshot())]).toStrictEqual([[crew.name, renamed.name], [renamed]]);
  expect(roleList(store.snapshot())).toBe(after);
});

it("a deleted identity leaves every role it was in, and no longer shows as the creator of those it made", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { aide, crew, leads } = await crewOf("store-roles-left");
  const shown = await opened([leads, crew]);
  const { store } = shown;
  const after = sentTwice({ event: { identity: aide, type: "identity-deleted" }, opened: shown });

  expect(roleList(store.snapshot())).toStrictEqual([crew, { ...leads, createdBy: null, members: [] }]);
  expect(roleList(store.snapshot())).toBe(after);
});
