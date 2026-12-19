import { adminClient, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { EventStream } from "../../sdk/index.ts";
import { boardStoreFor } from "./defaults.ts";
import { openAt } from "./render.tsx";
import { testAgentDisplayName } from "../../testing/index.ts";
import { watched } from "./watched.ts";

const NONE = 0;
const ONE = 1;
const TWO = 2;

interface Crew {
  readonly aide: string;
  readonly prefix: string;
  readonly reader: Awaited<ReturnType<typeof newIdentity>>;
}

async function crewOf(prefix: string): Promise<Crew> {
  const reader = await newIdentity({ kind: "human", name: `${prefix}-reader` });
  await newIdentity({ kind: "agent", name: `${prefix}-aide`, owner: `${prefix}-reader` });
  await adminClient().createRole({ name: `${prefix}-reviewers` });
  await adminClient().addRoleMember(`${prefix}-reviewers`, `${prefix}-aide`);
  await adminClient().createRole({ name: `${prefix}-leads` });
  return { aide: `${prefix}-aide`, prefix, reader };
}

async function openLive(crew: Crew, hash: string): Promise<() => Promise<void>> {
  const { client } = crew.reader;
  const { live, stream } = watched(client);
  const unmount = openAt({ boardStore: boardStoreFor({ client, live }), client, hash, live });
  const events: EventStream = await stream;
  return async () => {
    unmount();
    await events.close();
  };
}

function elementOf(element: unknown): HTMLElement {
  if (!(element instanceof HTMLElement)) {
    throw new TypeError("not an element");
  }
  return element;
}

function textsOf(elements: readonly unknown[]): readonly string[] {
  return elements.map((element) => elementOf(element).textContent);
}

function chipsIn(container: unknown): readonly string[] {
  const chips = within(elementOf(container)).queryByRole("list", { name: "Roles" });
  if (chips === null) {
    return [];
  }
  return textsOf(within(chips).getAllByRole("listitem"));
}

function aideChips(aide: string): readonly string[] {
  const list = screen.getByRole("list", { name: "Identities" });
  const name = new RegExp(testAgentDisplayName(aide), "u");
  return chipsIn(within(list).getByRole("link", { name }));
}

async function aideChipsCount(aide: string, count: number): Promise<readonly string[]> {
  const chips = await waitFor(() => {
    expect(aideChips(aide)).toHaveLength(count);

    return aideChips(aide);
  });
  return chips;
}

async function agentsFiltered(crew: Crew): Promise<() => Promise<void>> {
  const close = await openLive(crew, "#/agents");
  fireEvent.change(await screen.findByRole("textbox", { name: "Filter by name" }), { target: { value: crew.prefix } });
  return close;
}

it("a row shows its identity's role chips, never my-agents, and a role change on another client updates them live", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const crew = await crewOf("web-role-chips");
  const { aide, prefix } = crew;
  const close = await agentsFiltered(crew);
  const first = await aideChipsCount(aide, ONE);
  await adminClient().addRoleMember(`${prefix}-leads`, aide);
  const added = await aideChipsCount(aide, TWO);
  await adminClient().deleteRole(`${prefix}-reviewers`);

  expect([first, added, await aideChipsCount(aide, ONE)]).toStrictEqual([
    [`@${prefix}-reviewers`],
    [`@${prefix}-leads`, `@${prefix}-reviewers`],
    [`@${prefix}-leads`],
  ]);

  await close();
});

async function postedIn(crew: Crew): Promise<void> {
  const { prefix } = crew;
  await adminClient().createChannel({ name: prefix });
  await adminClient().addRoleMember(`${prefix}-leads`, `${prefix}-reader`);
  await crew.reader.client.createMessage({ channel: prefix, text: "Hello" });
}

it("the identity card shows the author's role chips, never my-agents", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const crew = await crewOf("web-role-card");
  const { prefix } = crew;
  await postedIn(crew);
  const close = await openLive(crew, `#/channels/${prefix}`);
  const messages = await screen.findByRole("feed", { name: "Messages" });
  fireEvent.pointerMove(await within(messages).findByRole("link", { name: `${prefix}-reader` }), {
    pointerType: "mouse",
  });

  expect(chipsIn(await screen.findByRole("dialog", { name: `${prefix}-reader` }))).toStrictEqual([`@${prefix}-leads`]);

  await close();
});

function roleRow(pattern: string): HTMLElement {
  return within(screen.getByRole("list", { name: "Roles" })).getByRole("link", { name: new RegExp(pattern, "u") });
}

function rowShown(name: string): readonly [string, number] {
  const row = roleRow(name);
  return [row.textContent, within(row).queryAllByTestId("replier-avatar").length];
}

function currentTab(): string | null {
  const tab = screen.getByRole("navigation", { name: "Members" }).querySelector('[aria-current="page"]');
  if (tab === null) {
    return null;
  }
  return tab.textContent;
}

it("the Roles tab lists each role with its member count, avatars and creator, and my-agents marked Automatic", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const crew = await crewOf("web-roles-tab");
  const { prefix } = crew;
  await adminClient().addRoleMember(`${prefix}-reviewers`, `${prefix}-reader`);
  const close = await openLive(crew, "#/roles");
  await waitFor(() => roleRow(`${prefix}-reviewers`));

  expect([
    rowShown(`${prefix}-reviewers`),
    rowShown(`${prefix}-leads`),
    rowShown("^@?my-agents"),
    currentTab(),
  ]).toStrictEqual([
    [`@${prefix}-reviewers2 members · Created by admin`, TWO],
    [`@${prefix}-leads0 members · Created by admin`, NONE],
    ["@my-agentsAutomatic1 member", ONE],
    "Roles",
  ]);

  await close();
});

async function closedRole(panel: unknown): Promise<string> {
  fireEvent.click(within(elementOf(panel)).getByRole("link", { name: "Roles" }));
  await waitFor(() => {
    expect(screen.queryByRole("region", { name: "Role" })).toBeNull();
  });
  await screen.findByRole("list", { name: "Roles" });
  return globalThis.location.hash;
}

function detailOf(panel: unknown): string {
  return within(elementOf(panel)).getByText(/ · Mentioning /u).textContent;
}

it("opening a role shows its members read-only, and my-agents is your own agents with no edit controls, and its back link returns to the Roles tab", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const crew = await crewOf("web-role-panel");
  const close = await openLive(crew, "#/roles/my-agents");
  const panel = await screen.findByRole("region", { name: "Role" });
  const members = await within(panel).findByRole("list", { name: "Identities" });
  const shown = [
    within(panel).getByRole("heading", { name: "my-agents" }).textContent,
    detailOf(panel),
    textsOf(within(members).getAllByRole("link")).some((text) => text.includes(crew.aide)),
    within(panel).queryAllByRole("button", { name: /add|remove|rename|delete|edit/iu }).length,
    within(panel).queryAllByRole("textbox").length,
  ];

  expect([shown, await closedRole(panel)]).toStrictEqual([
    ["my-agents", "1 member · Mentioning my-agents in a message mentions each of your agents", true, NONE, NONE],
    "#/roles",
  ]);

  await close();
});

async function orphaned(prefix: string): Promise<void> {
  const maker = await newIdentity({ kind: "human", name: `${prefix}-maker` });
  await adminClient().makeAdmin(`${prefix}-maker`);
  await maker.client.createRole({ name: `${prefix}-orphans` });
  await adminClient().deleteIdentity(`${prefix}-maker`);
}

it("a role whose creator was deleted shows no creator", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const crew = await crewOf("web-role-orphan");
  const { prefix } = crew;
  await orphaned(prefix);
  const close = await openLive(crew, "#/roles");
  await waitFor(() => roleRow(`${prefix}-orphans`));

  expect(rowShown(`${prefix}-orphans`)).toStrictEqual([`@${prefix}-orphans0 members`, NONE]);

  await close();
});

it("opening a role nobody has says it is unknown", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const crew = await crewOf("web-role-unknown");
  const close = await openLive(crew, `#/roles/${crew.prefix}-nobody`);
  const panel = await screen.findByRole("region", { name: "Role" });

  await expect(within(panel).findByText("Unknown role")).resolves.toBeInstanceOf(HTMLElement);

  expect(within(panel).queryAllByRole("list")).toHaveLength(NONE);

  await close();
});
