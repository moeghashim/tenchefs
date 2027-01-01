import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { test as base, expect } from "@playwright/test";
import { copied, copiesRecorded, walk } from "./walk.ts";
import { inPane, inProfile, sidebarLink } from "./regions.ts";
import { logIn } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const NONE = 0;

function field(page: Page, role: "checkbox" | "textbox", name: string): Locator {
  return page.getByRole("dialog", { exact: true, name: "Add person" }).getByRole(role, { exact: true, name });
}

function addPerson(page: Page): Locator {
  return inPane(page).getByRole("button", { exact: true, name: "Add person" });
}

async function adminOnPeople(page: Page, name: string): Promise<void> {
  const { token } = await newIdentity({ kind: "human", name });
  await adminClient().makeAdmin(name);
  await logIn({ page, token, url: "/#/people" });

  await expect(addPerson(page)).toBeVisible();
}

async function filledByKeys(page: Page, name: string): Promise<void> {
  const [nameField, displayName] = [field(page, "textbox", "Name"), field(page, "textbox", "Display name")];
  const admin = field(page, "checkbox", "Admin");
  await addPerson(page).focus();
  await walk({
    page,
    steps: [
      { focused: nameField, keys: "Enter" },
      { focused: nameField, keys: name, typed: true },
      { focused: displayName, keys: "Tab" },
      { focused: displayName, keys: "Grace Hopper", typed: true },
      { focused: admin, keys: "Tab" },
      { focused: admin, keys: "Space" },
    ],
  });

  await expect(admin).toBeChecked();
}

function inNewProfile(page: Page, name: string): Locator {
  return inProfile(page).getByRole("button", { exact: true, name });
}

function linkShown(page: Page): Locator {
  return inProfile(page).getByLabel("Login link", { exact: true });
}

async function linkCopiedByKeys(page: Page): Promise<string> {
  const link = (await linkShown(page).textContent()) ?? "";
  await walk({
    page,
    steps: [
      { focused: inNewProfile(page, "Copy link"), keys: "Enter", shows: [copied({ page, text: link })] },
      { focused: inNewProfile(page, "Done"), keys: "Tab" },
    ],
  });
  await page.keyboard.press("Enter");

  await expect(linkShown(page)).toHaveCount(NONE);

  return link;
}

test("an admin adds an admin by keyboard alone, and the login link, shown once, logs them in elsewhere", async ({
  browser,
  page,
}) => {
  await copiesRecorded(page);
  const name = unique("browser-add-person");
  await adminOnPeople(page, `${name}-by`);
  await filledByKeys(page, name);
  await page.keyboard.press("Enter");

  await expect(inNewProfile(page, "Copy link")).toBeFocused();
  await expect(inNewProfile(page, "Remove admin")).toBeVisible();

  const fresh = await browser.newPage();
  await fresh.goto(await linkCopiedByKeys(page));

  await expect(sidebarLink({ label: "Grace Hopper", page: fresh })).toBeVisible();
});

test("a taken name is refused in the form, and Escape closes it with focus back on Add person", async ({ page }) => {
  const name = unique("browser-add-taken");
  await adminOnPeople(page, name);
  await filledByKeys(page, name);
  await page.keyboard.press("Enter");

  await expect(page.getByRole("dialog", { exact: true, name: "Add person" }).getByRole("alert")).toHaveText(
    `Couldn't add the person (identity_exists): The name ${name} is taken.`,
  );
  await expect(field(page, "textbox", "Name")).toHaveValue(name);

  await walk({ page, steps: [{ focused: addPerson(page), keys: "Escape" }] });
});

test("someone who isn't an admin sees no Add person", async ({ page }) => {
  const name = unique("browser-add-member");
  const { token } = await newIdentity({ kind: "human", name });
  await logIn({ page, token, url: "/#/people" });

  await expect(inPane(page).getByRole("list", { exact: true, name: "Identities" })).toBeVisible();
  await expect(addPerson(page)).toHaveCount(NONE);
});
