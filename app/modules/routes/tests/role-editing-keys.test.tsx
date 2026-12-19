import { adminClient, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { inDialog, inPane } from "./regions.ts";
import type { CookoutClient } from "../../sdk/index.ts";
import { alertSaying } from "./alerts.ts";
import { openAt } from "./render.tsx";

function rolePanel(): HTMLElement {
  return screen.getByRole("region", { name: "Role" });
}

async function boxShown(): Promise<HTMLElement> {
  const panel = await screen.findByRole("region", { name: "Role" });
  const box = await within(panel).findByRole("combobox", { name: "Add member" });
  box.focus();
  return box;
}

function typed(text: string): void {
  fireEvent.input(within(rolePanel()).getByRole("combobox", { name: "Add member" }), { target: { value: text } });
}

function pressed(key: string): void {
  fireEvent.keyDown(within(rolePanel()).getByRole("combobox", { name: "Add member" }), { key });
}

async function members(role: string): Promise<readonly string[]> {
  const { role: found } = await adminClient().getRole(role);
  return found.members;
}

async function roleWithCandidates(prefix: string): Promise<string> {
  await newIdentity({ kind: "human", name: `${prefix}-ada` });
  await newIdentity({ kind: "human", name: `${prefix}-amy` });
  await adminClient().createRole({ name: `${prefix}-crew` });
  return `${prefix}-crew`;
}

async function keysOpened(prefix: string): Promise<{ readonly role: string; readonly close: () => void }> {
  const role = await roleWithCandidates(prefix);
  const close = openAt({ client: adminClient(), hash: `#/roles/${role}` });
  await boxShown();
  typed(`${prefix}-`);
  await screen.findByRole("listbox", { name: "Identities to add" });
  return { close, role };
}

it("in the Add member box ↓ and ↑ move the highlight, wrapping, and Enter adds the highlighted match", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const { close, role } = await keysOpened("web-role-keys");
  pressed("ArrowDown");
  pressed("ArrowDown");
  pressed("ArrowUp");
  pressed("Enter");

  await waitFor(async () => {
    await expect(members(role)).resolves.toStrictEqual(["web-role-keys-amy"]);
  });

  close();
});

it("in the Add member box Escape empties it, and with no match ↓ and Enter add nobody", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const { close, role } = await keysOpened("web-role-esc");
  pressed("Escape");
  pressed("Escape");
  typed("web-role-esc-nobody");
  pressed("ArrowDown");
  pressed("Enter");

  expect([
    within(rolePanel()).getByRole("combobox", { name: "Add member" }),
    screen.queryByRole("listbox", { name: "Identities to add" }),
    await members(role),
  ]).toStrictEqual([expect.objectContaining({ value: "web-role-esc-nobody" }), null, []]);

  close();
});

function refusingAdds(): CookoutClient {
  const client = adminClient();
  return {
    ...client,
    addRoleMember: async () => {
      const added = await client.addRoleMember("web-role-refused-crew", "web-role-refused-nobody");
      return added;
    },
  };
}

it("a refused add shows its refusal under the Add member box", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  await roleWithCandidates("web-role-refused");
  const close = openAt({ client: refusingAdds(), hash: "#/roles/web-role-refused-crew" });
  await boxShown();
  typed("web-role-refused-ada");
  await screen.findByRole("listbox", { name: "Identities to add" });
  pressed("Enter");
  const alert = await alertSaying("Couldn't change the members");

  expect(alert.textContent).toMatch(/^Couldn't change the members \(identity_not_found\)/u);

  close();
});

function refusingDeletes(): CookoutClient {
  const client = adminClient();
  return {
    ...client,
    deleteRole: async () => {
      const deleted = await client.deleteRole("web-role-refused-missing");
      return deleted;
    },
  };
}

it("a refused delete shows its refusal in the dialog", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  await adminClient().createRole({ name: "web-role-undeleted" });
  const close = openAt({ client: refusingDeletes(), hash: "#/roles/web-role-undeleted" });
  fireEvent.click(
    await within(await screen.findByRole("region", { name: "Role" })).findByRole("button", {
      name: "Delete",
    }),
  );
  await screen.findByRole("alertdialog", { name: "Delete web-role-undeleted?" });
  fireEvent.click(inDialog().getByRole("button", { name: "Delete" }));
  const alert = await alertSaying("Couldn't delete the role");

  expect(alert.textContent).toMatch(/^Couldn't delete the role \(role_not_found\)/u);

  close();
});

it("escape cancels the Create a role dialog and closes it", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const close = openAt({ client: adminClient(), hash: "#/roles" });
  fireEvent.click(await inPane().findByRole("button", { name: "Create a role" }));
  const dialog = await screen.findByRole("dialog", { name: "Create a role" });
  fireEvent.keyDown(dialog, { key: "Escape" });

  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: "Create a role" })).toBeNull();
  });

  close();
});
