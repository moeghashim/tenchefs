import { adminClient, agentOption, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import type { CookoutClient } from "../../sdk/index.ts";
import { createTestAgent } from "../../testing/index.ts";
import { openAt } from "./render.tsx";

const MENTIONS = { name: "Mention suggestions" };

async function openChannel(client: CookoutClient, channel: string): Promise<() => void> {
  await adminClient().createChannel({ name: channel });
  const close = openAt({ client, hash: `#/channels/${channel}` });
  await screen.findByLabelText("Message");
  return close;
}

function box(): HTMLTextAreaElement {
  return screen.getByLabelText("Message", { selector: "textarea" });
}

function type(text: string): void {
  fireEvent.change(box(), { target: { value: text } });
}

async function suggestedFor(text: string): Promise<readonly (string | null)[]> {
  type(text);
  const list = await screen.findByRole("listbox", MENTIONS);
  const shown: (string | null)[] = [];
  for (const option of within(list).getAllByRole("option")) {
    shown.push(option.textContent);
  }
  return shown;
}

async function rolesNamed(prefix: string): Promise<void> {
  await newIdentity({ kind: "human", name: `${prefix}-bob` });
  await newIdentity({ kind: "agent", name: `${prefix}-dee` });
  await adminClient().createRole({ name: `${prefix}-cats` });
  await adminClient().addRoleMember(`${prefix}-cats`, `${prefix}-bob`);
  await adminClient().addRoleMember(`${prefix}-cats`, `${prefix}-dee`);
  await adminClient().createRole({ name: `${prefix}-ants` });
  await adminClient().addRoleMember(`${prefix}-ants`, `${prefix}-bob`);
}

it("typing @ suggests the roles starting with what follows it, sorted by name among the identities", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const prefix = "rolesug-order";
  await rolesNamed(prefix);
  const close = await openChannel(adminClient(), prefix);

  const all = await suggestedFor(`Ping @${prefix}-`);
  const narrowed = await suggestedFor(`Ping @${prefix}-c`);

  expect([all, narrowed]).toStrictEqual([
    [
      `@${prefix}-antsRole · 1 member`,
      `@${prefix}-bob`,
      `@${prefix}-catsRole · 2 members`,
      agentOption(`${prefix}-dee`),
    ],
    [`@${prefix}-catsRole · 2 members`],
  ]);

  close();
});

it("a role row shows its name without an @ beside an @ icon, and no presence", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const prefix = "rolesug-row";
  await rolesNamed(prefix);
  const close = await openChannel(adminClient(), prefix);

  await suggestedFor(`@${prefix}-ca`);
  const row = screen.getByRole("option", { name: new RegExp(`^${prefix}-cats`, "u") });

  expect([
    within(row).getByText(`${prefix}-cats`).textContent,
    within(row).getByText("Role · 2 members").textContent,
    within(row).queryByTestId("replier-avatar"),
  ]).toStrictEqual([`${prefix}-cats`, "Role · 2 members", null]);

  close();
});

it("choosing a role puts @ and its name and a space in place of the mention being typed", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const prefix = "rolesug-pick";
  await rolesNamed(prefix);
  const close = await openChannel(adminClient(), prefix);

  await suggestedFor(`Over to @${prefix}-an`);
  fireEvent.mouseDown(screen.getByRole("option", { name: new RegExp(`^${prefix}-ants`, "u") }));

  expect(box().value).toBe(`Over to @${prefix}-ants `);

  close();
});

async function ownerOfAgents(prefix: string): Promise<CookoutClient> {
  const owner = await newIdentity({ kind: "human", name: `${prefix}-owner` });
  const chief = await newIdentity({ kind: "agent", name: `${prefix}-chief`, owner: `${prefix}-owner` });
  await newIdentity({ kind: "agent", name: `${prefix}-helper`, owner: `${prefix}-owner` });
  await createTestAgent({ broughtIn: true, by: chief.client, name: `${prefix}-worker` });
  return owner.client;
}

it("@my-agents is suggested with the count of the author's agents that no agent brought in", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const owner = await ownerOfAgents("rolesug-mine");
  const close = await openChannel(owner, "rolesug-mine");

  await expect(suggestedFor("Hey @my-ag")).resolves.toStrictEqual(["@my-agentsRole · 2 members"]);

  close();
});
