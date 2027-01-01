import type { Locator, Page } from "@playwright/test";
import { test as base, expect } from "@playwright/test";
import { inPane, inSidebar, sidebarLink } from "./regions.ts";
import { logIn, sessionTokenOf } from "./login.ts";
import { newIdentity } from "./people.ts";
import { probeFixtures } from "./probe.ts";
import { testClient } from "../../../testing/index.ts";
import { unique } from "./names.ts";
import { walk } from "./walk.ts";

const test = base.extend(probeFixtures);

interface LoggedIn {
  readonly own: Locator;
  readonly session: string;
}

async function loggedInAs(page: Page, name: string): Promise<LoggedIn> {
  const { token } = await newIdentity({ kind: "human", name });
  await logIn({ page, token });
  const own = sidebarLink({ label: name, page });

  await expect(
    inSidebar(page).getByRole("button", { exact: true, includeHidden: true, name: `@${name} actions` }),
  ).toBeAttached();

  return { own, session: await sessionTokenOf(page) };
}

async function sessionEnded(page: Page, session: string): Promise<void> {
  await expect(inPane(page).getByRole("button", { exact: true, name: "💻 Approve from another device" })).toBeFocused();
  await expect(testClient({ token: session }).whoami()).rejects.toMatchObject({ code: "token_unknown" });
}

function choice(menu: Locator, name: string): Locator {
  return menu.getByRole("menuitem", { exact: true, name });
}

test("Shift+F10 on your own name in the sidebar opens its menu, whose Log out ends this browser's session", async ({
  page,
}) => {
  const name = unique("browser-log-out-menu");
  const { own, session } = await loggedInAs(page, name);
  const menu = page.getByRole("menu", { exact: true, name: `@${name} actions` });
  await own.focus();
  await walk({
    page,
    steps: [
      { focused: choice(menu, "View profile"), keys: "Shift+F10" },
      { focused: choice(menu, "Copy name"), keys: "ArrowDown" },
      { focused: choice(menu, "Log out"), keys: "ArrowDown" },
    ],
  });
  await page.keyboard.press("Enter");
  await sessionEnded(page, session);
});

test("Delete on your own name in the sidebar does nothing, and its menu still opens", async ({ page }) => {
  const name = unique("browser-log-out-key");
  const { own, session } = await loggedInAs(page, name);
  const menu = page.getByRole("menu", { exact: true, name: `@${name} actions` });
  await own.focus();
  await page.keyboard.press("Delete");
  await walk({ page, steps: [{ focused: choice(menu, "View profile"), keys: "Shift+F10" }] });

  await expect(testClient({ token: session }).whoami()).resolves.toMatchObject({ identity: { name } });
});
