import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { expect, test } from "@playwright/test";
import { inRolePage } from "./regions.ts";
import { logIn } from "./login.ts";
import { unique } from "./names.ts";

interface Crew {
  readonly prefix: string;
  readonly role: string;
  readonly first: string;
  readonly second: string;
}

function crewNamed(prefix: string): Crew {
  return { first: `${prefix}-ada`, prefix, role: `${prefix}-crew`, second: `${prefix}-amy` };
}

async function crewIn(page: Page): Promise<Crew> {
  const crew = crewNamed(unique("browser-role-box"));
  const { token } = await newIdentity({ kind: "human", name: `${crew.prefix}-lead` });
  await adminClient().makeAdmin(`${crew.prefix}-lead`);
  await newIdentity({ kind: "human", name: crew.first });
  await newIdentity({ kind: "human", name: crew.second });
  await adminClient().createRole({ name: crew.role });
  await logIn({ page, token, url: `/#/roles/${crew.role}` });
  return crew;
}

function addBox(page: Page): Locator {
  return inRolePage(page).getByRole("combobox", { exact: true, name: "Add member" });
}

async function activeOption(box: Locator): Promise<string | null> {
  const id = await box.getAttribute("aria-activedescendant");
  if (id === null) {
    return null;
  }
  return box.page().locator(`[id="${id}"]`).textContent();
}

function activeOptionOf(box: Locator): () => Promise<string | null> {
  return async () => {
    const shown = await activeOption(box);
    return shown;
  };
}

function optionsIn(page: Page): Locator {
  return inRolePage(page).getByRole("listbox", { exact: true, name: "Identities to add" });
}

async function typedPrefix(page: Page): Promise<Crew> {
  const crew = await crewIn(page);
  const box = addBox(page);
  await box.focus();
  await box.pressSequentially(crew.prefix);
  return crew;
}

async function expectAdded(page: Page, name: string): Promise<void> {
  await expect(inRolePage(page).getByRole("button", { exact: true, name: `Remove ${name}` })).toBeVisible();
  await expect(addBox(page)).toHaveValue("");
  await expect(addBox(page)).toBeFocused();
  await expect(optionsIn(page)).toBeHidden();
}

function membersOf(role: string): () => Promise<readonly string[]> {
  return async () => {
    const { role: found } = await adminClient().getRole(role);
    return found.members;
  };
}

test("an admin adds a member by keyboard: typing lists matches, ↓ highlights the next and Enter adds it", async ({
  page,
}) => {
  const crew = await typedPrefix(page);
  const box = addBox(page);
  const options = optionsIn(page);

  await expect(box).toHaveAttribute("aria-expanded", "true");
  await expect(options.getByRole("option", { selected: true })).toHaveText(new RegExp(`^@${crew.first}`, "u"));

  await page.keyboard.press("ArrowDown");

  await expect.poll(activeOptionOf(box)).toMatch(new RegExp(`^@${crew.second}`, "u"));

  await page.keyboard.press("Enter");

  await expect.poll(membersOf(crew.role)).toStrictEqual([crew.second]);

  await expectAdded(page, crew.second);
});

test("Escape empties the Add member box and hides its list", async ({ page }) => {
  await typedPrefix(page);
  const box = addBox(page);

  await expect(optionsIn(page)).toBeVisible();

  await page.keyboard.press("Escape");

  await expect(box).toHaveValue("");
  await expect(optionsIn(page)).toBeHidden();
  await expect(box).toBeFocused();
});
