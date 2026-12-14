import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { expect, test } from "@playwright/test";
import { inRolePage } from "./regions.ts";
import { logIn } from "./login.ts";
import { unique } from "./names.ts";

const HALF = 2;
const NEAR = 2;
const NONE = 0;
const ONE = 1;

async function middleOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error("not drawn");
  }
  return box.y + box.height / HALF;
}

async function leftOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error("not drawn");
  }
  return box.x;
}

async function offCentre(control: Locator, row: Locator): Promise<number> {
  return Math.abs((await middleOf(control)) - (await middleOf(row)));
}

interface Crew {
  readonly prefix: string;
  readonly role: string;
  readonly member: string;
  readonly token: string;
}

async function crewIn(prefix: string): Promise<Crew> {
  const { token } = await newIdentity({ kind: "human", name: `${prefix}-member` });
  await adminClient().createRole({ name: `${prefix}-crew` });
  await adminClient().addRoleMember(`${prefix}-crew`, `${prefix}-member`);
  return { member: `${prefix}-member`, prefix, role: `${prefix}-crew`, token };
}

async function adminIn(page: Page): Promise<Crew> {
  const crew = await crewIn(unique("browser-role-page"));
  const { token } = await newIdentity({ kind: "human", name: `${crew.prefix}-lead` });
  await adminClient().makeAdmin(`${crew.prefix}-lead`);
  await logIn({ page, token, url: `/#/roles/${crew.role}` });
  return crew;
}

function button(page: Page, name: string): Locator {
  return inRolePage(page).getByRole("button", { exact: true, name });
}

function backLink(page: Page): Locator {
  return inRolePage(page).getByRole("link", { exact: true, name: "Roles" });
}

async function expectNoEditing(page: Page, member: string): Promise<void> {
  await expect(inRolePage(page).getByRole("list", { exact: true, name: "Identities" }).getByRole("link")).toHaveCount(
    ONE,
  );
  await expect(button(page, "Rename")).toHaveCount(NONE);
  await expect(button(page, "Delete")).toHaveCount(NONE);
  await expect(button(page, `Remove ${member}`)).toHaveCount(NONE);
  await expect(inRolePage(page).getByRole("combobox")).toHaveCount(NONE);
}

async function lefts(page: Page, row: Locator): Promise<readonly number[]> {
  const role = inRolePage(page);
  const back = await leftOf(backLink(page));
  const shown = [
    await leftOf(row),
    await leftOf(role.getByText("Add member", { exact: true })),
    await leftOf(role.getByRole("combobox", { exact: true, name: "Add member" })),
  ];
  return shown.map((left) => Math.round(left - back));
}

test("an admin's role page has Rename and Delete centred on its header row, and its parts share one left edge", async ({
  page,
}) => {
  const crew = await adminIn(page);
  const name = inRolePage(page).getByRole("heading", { exact: true, level: 2, name: crew.role });

  await expect(name).toBeVisible();
  await expect(button(page, `Remove ${crew.member}`)).toHaveText("Remove");
  await expect(inRolePage(page).getByRole("heading", { exact: true, level: 3, name: "Members" })).toBeVisible();

  const row = name.locator("xpath=../..");

  expect([
    (await offCentre(button(page, "Rename"), row)) < NEAR,
    (await offCentre(button(page, "Delete"), row)) < NEAR,
  ]).toStrictEqual([true, true]);
  expect(await lefts(page, row)).toStrictEqual([NONE, NONE, NONE]);
});

test("a non-admin's role page shows its header and members with no Rename, Delete, Add member or Remove", async ({
  page,
}) => {
  const crew = await crewIn(unique("browser-role-viewer"));
  await logIn({ page, token: crew.token, url: `/#/roles/${crew.role}` });

  await expect(inRolePage(page).getByRole("heading", { exact: true, level: 2, name: crew.role })).toBeVisible();

  await expectNoEditing(page, crew.member);
});

test("the automatic role's page lists your agents with no editing, and ← Roles goes back to the list", async ({
  page,
}) => {
  const prefix = unique("browser-role-mine");
  const { token } = await newIdentity({ kind: "human", name: `${prefix}-owner` });
  await newIdentity({ kind: "agent", name: `${prefix}-aide`, owner: `${prefix}-owner` });
  await logIn({ page, token, url: "/#/roles/my-agents" });

  await expect(inRolePage(page).getByRole("heading", { exact: true, level: 2, name: "my-agents" })).toBeVisible();

  await expectNoEditing(page, `${prefix}-aide`);

  await backLink(page).click();

  await expect(page.getByRole("list", { exact: true, name: "Roles" })).toBeVisible();
});
