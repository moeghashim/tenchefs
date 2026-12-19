import { adminClient, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { inDialog, inPane } from "./regions.ts";
import { openAt } from "./render.tsx";

const NONE = 0;
const ONE = 1;
const TWO = 2;
const LAST = -1;

function rolesList(): HTMLElement {
  return screen.getByRole("list", { name: "Roles" });
}

function roleNames(): readonly string[] {
  const names: string[] = [];
  for (const name of rolesList().querySelectorAll("a span.font-semibold")) {
    names.push(name.textContent);
  }
  return names;
}

function rolePanel(): HTMLElement {
  return screen.getByRole("region", { name: "Role" });
}

function memberNames(): readonly string[] {
  const list = within(rolePanel()).queryByRole("list", { name: "Identities" });
  if (list === null) {
    return [];
  }
  const names: string[] = [];
  for (const link of within(list).queryAllByRole("link")) {
    names.push((link.getAttribute("href") ?? "").split("profile=").at(LAST) ?? "");
  }
  return names;
}

async function backToRoles(): Promise<readonly string[]> {
  fireEvent.click(within(rolePanel()).getByRole("link", { name: "Roles" }));
  await waitFor(() => rolesList());
  return roleNames();
}

function detailLine(): string {
  return within(rolePanel()).getByText(/ · Mentioning /u).textContent;
}

function textOf(element: unknown): string {
  if (!(element instanceof HTMLElement)) {
    throw new TypeError("not an element");
  }
  return element.textContent;
}

function textsIn(elements: readonly unknown[]): readonly string[] {
  return elements.map((element) => textOf(element));
}

function anyEndsWith(texts: readonly string[], ending: string): boolean {
  return texts.some((text) => text.endsWith(ending));
}

function buttonTexts(): readonly string[] {
  return textsIn(within(rolePanel()).getAllByRole("button")).filter((text) => text !== "");
}

async function suggested(text: string): Promise<readonly string[]> {
  const box = within(rolePanel()).getByRole("combobox", { name: "Add member" });
  box.focus();
  fireEvent.input(box, { target: { value: text } });
  const options = await screen.findByRole("listbox", { name: "Identities to add" });
  const texts = await waitFor(() => {
    const shown = textsIn(within(options).getAllByRole("option"));

    expect(shown).toHaveLength(TWO);

    return shown;
  });
  return texts;
}

async function createdRole(name: string): Promise<void> {
  fireEvent.click(await inPane().findByRole("button", { name: "Create a role" }));
  const dialog = await screen.findByRole("dialog", { name: "Create a role" });
  fireEvent.change(within(dialog).getByRole("textbox", { name: "Role name" }), { target: { value: name } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
}

async function renamedRole(to: string): Promise<void> {
  fireEvent.click(within(rolePanel()).getByRole("button", { name: "Rename" }));
  const dialog = await screen.findByRole("dialog", { name: "Rename the role" });
  fireEvent.change(within(dialog).getByRole("textbox", { name: "New name" }), { target: { value: to } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Rename" }));
}

async function deletedRole(name: string): Promise<void> {
  fireEvent.click(within(rolePanel()).getByRole("button", { name: "Delete" }));
  await screen.findByRole("alertdialog", { name: `Delete ${name}?` });
  fireEvent.click(inDialog().getByRole("button", { name: "Delete" }));
}

function addBox(): HTMLElement {
  return within(rolePanel()).getByRole("combobox", { name: "Add member" });
}

async function addedMember(text: string, name: string): Promise<void> {
  const box = addBox();
  box.focus();
  fireEvent.input(box, { target: { value: text } });
  const options = await screen.findByRole("listbox", { name: "Identities to add" });
  fireEvent.mouseDown(await within(options).findByRole("option", { name: new RegExp(`^@${name}`, "u") }));
}

it("an admin creates a role from the Roles tab, which lists and opens it", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const close = openAt({ client: adminClient(), hash: "#/roles" });
  await createdRole("web-role-edit-made");
  const heading = await within(await screen.findByRole("region", { name: "Role" })).findByRole("heading", {
    name: "web-role-edit-made",
  });

  const { hash } = globalThis.location;
  const names = await backToRoles();

  expect([heading.textContent, hash, names.includes("web-role-edit-made")]).toStrictEqual([
    "web-role-edit-made",
    "#/roles/web-role-edit-made",
    true,
  ]);

  close();
});

it("a name in use shows the role_exists refusal in the dialog", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  await adminClient().createRole({ name: "web-role-edit-taken" });
  const close = openAt({ client: adminClient(), hash: "#/roles" });
  await createdRole("web-role-edit-taken");
  const dialog = screen.getByRole("dialog", { name: "Create a role" });

  await expect(within(dialog).findByText(/^Couldn't create the role \(role_exists\)/u)).resolves.toBeInstanceOf(
    HTMLElement,
  );

  close();
});

it("an admin renames a role from its view, and the list and the view follow", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  await adminClient().createRole({ name: "web-role-edit-old" });
  const close = openAt({ client: adminClient(), hash: "#/roles/web-role-edit-old" });
  await within(await screen.findByRole("region", { name: "Role" })).findByRole("button", { name: "Rename" });
  await renamedRole("web-role-edit-new");
  await waitFor(() => within(rolePanel()).getByRole("heading", { name: "web-role-edit-new" }));

  expect(globalThis.location.hash).toBe("#/roles/web-role-edit-new");

  const names = await backToRoles();

  expect([names.includes("web-role-edit-new"), names.includes("web-role-edit-old")]).toStrictEqual([true, false]);

  close();
});

it("an admin deletes a role, and focus lands on the Roles tab", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  await adminClient().createRole({ name: "web-role-edit-gone" });
  const close = openAt({ client: adminClient(), hash: "#/roles/web-role-edit-gone" });
  await within(await screen.findByRole("region", { name: "Role" })).findByRole("button", { name: "Delete" });
  await deletedRole("web-role-edit-gone");
  await waitFor(() => {
    expect(globalThis.document.activeElement).toHaveProperty("textContent", "Roles");
  });

  expect([roleNames().includes("web-role-edit-gone"), globalThis.location.hash]).toStrictEqual([false, "#/roles"]);

  close();
});

async function crewOpened(prefix = "web-role-edit"): Promise<() => void> {
  await newIdentity({ kind: "human", name: `${prefix}-ada` });
  await newIdentity({ kind: "human", name: `${prefix}-bob` });
  await adminClient().createRole({ name: `${prefix}-crew` });
  await adminClient().addRoleMember(`${prefix}-crew`, `${prefix}-bob`);
  const close = openAt({ client: adminClient(), hash: `#/roles/${prefix}-crew` });
  await within(await screen.findByRole("region", { name: "Role" })).findByRole("combobox", {
    name: "Add member",
  });
  return close;
}

it("an admin adds a member from the Add member box and removes one, and the members and the row's count follow", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const close = await crewOpened();
  await addedMember("web-role-edit-", "web-role-edit-ada");
  await waitFor(() => {
    expect(memberNames()).toHaveLength(TWO);
  });
  fireEvent.click(within(rolePanel()).getByRole("button", { name: "Remove web-role-edit-bob" }));
  await waitFor(() => {
    expect(memberNames()).toHaveLength(ONE);
  });

  expect([memberNames(), detailLine().startsWith("1 member · Created by admin · ")]).toStrictEqual([
    ["web-role-edit-ada"],
    true,
  ]);

  close();
});

interface Viewing {
  readonly close: () => void;
  readonly list: HTMLElement;
  readonly panel: HTMLElement;
}

function linkTexts(list: unknown): readonly string[] {
  if (!(list instanceof HTMLElement)) {
    throw new TypeError("not an element");
  }
  return textsIn(within(list).getAllByRole("link"));
}

async function viewerOpened(): Promise<Viewing> {
  const { client } = await newIdentity({ kind: "human", name: "web-role-edit-viewer" });
  await newIdentity({ kind: "agent", name: "web-role-edit-helper", owner: "web-role-edit-viewer" });
  await adminClient().createRole({ name: "web-role-edit-seen" });
  await adminClient().addRoleMember("web-role-edit-seen", "web-role-edit-viewer");
  await adminClient().addRoleMember("web-role-edit-seen", "web-role-edit-helper");
  const close = openAt({ client, hash: "#/roles/web-role-edit-seen" });
  const panel = await screen.findByRole("region", { name: "Role" });
  const list = await within(panel).findByRole("list", { name: "Identities" });
  await waitFor(() => {
    expect(linkTexts(list)).toHaveLength(TWO);
  });
  return { close, list, panel };
}

it("a non-admin sees the members as a Person or an agent's owner, and no create, Add member, Remove, Rename or Delete", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const { close, list, panel } = await viewerOpened();

  expect([
    inPane().queryAllByRole("button", { name: "Create a role" }).length,
    within(panel).queryAllByRole("button", { name: /remove|rename|delete/iu }).length,
    within(panel).queryAllByRole("combobox").length,
    within(panel).getByRole("heading", { name: "Members" }).tagName,
    anyEndsWith(linkTexts(list), "Person"),
    anyEndsWith(linkTexts(list), "Agent · owned by web-role-edit-viewer"),
  ]).toStrictEqual([NONE, NONE, NONE, "H3", true, true]);

  close();
});

it("an admin's role page heads with its name, count, creator, date and mention, Rename and Delete, a labelled Add member and suggestions naming each kind", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  await newIdentity({ kind: "agent", name: "web-role-page-aide", owner: "admin" });
  const close = await crewOpened("web-role-page");
  const texts = await suggested("web-role-page-a");

  expect([
    detailLine().startsWith("1 member · Created by admin · "),
    detailLine().endsWith(" · Mentioning web-role-page-crew in a message mentions each member"),
    within(rolePanel()).getByText("Add member").tagName,
    buttonTexts(),
    texts.includes("@web-role-page-adaPerson"),
    anyEndsWith(texts, " · Agent"),
  ]).toStrictEqual([true, true, "LABEL", ["Rename", "Delete", "Remove"], true, true]);

  close();
});
