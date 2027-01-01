import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { test as base, expect } from "@playwright/test";
import { inPane, sidebarLink } from "./regions.ts";
import { logIn, sessionTokenOf } from "./login.ts";
import { token as asToken } from "../../../identities/index.ts";
import { loginLinkWebPath } from "../../../logins/index.ts";
import { probeFixtures } from "./probe.ts";
import { testClient } from "../../../testing/index.ts";
import { unique } from "./names.ts";
import { walk } from "./walk.ts";

const test = base.extend(probeFixtures);

interface Opened {
  readonly me: string;
  readonly secret: string;
  readonly session: string;
  readonly them: string;
}

interface Opening {
  readonly forMe?: true;
  readonly page: Page;
  readonly prefix: string;
}

async function openedLink({ forMe, page, prefix }: Opening): Promise<Opened> {
  const [me, them] = [unique(`${prefix}-me`), unique(`${prefix}-them`)];
  const { token } = await newIdentity({ kind: "human", name: me });
  await newIdentity({ kind: "human", name: them });
  const { link } = await adminClient().createLoginLink({ false: them, true: me }[`${forMe === true}`]);
  const [, secret = ""] = link.split(loginLinkWebPath);
  await logIn({ page, token });

  await expect(sidebarLink({ label: me, page })).toBeVisible();

  const session = await sessionTokenOf(page);
  await page.goto(`/#/login-link/${secret}`);
  return { me, secret, session, them };
}

function button(page: Page, name: string): Locator {
  return inPane(page).getByRole("button", { exact: true, name });
}

function inboxHeading(page: Page): Locator {
  return inPane(page).getByRole("heading", { exact: true, level: 1, name: "Inbox" });
}

async function redeemedBy(baseURL: string | undefined, secret: string): Promise<string> {
  const { identity } = await testClient({ env: {}, url: baseURL ?? "" }).redeemLoginLink(asToken(secret));
  return identity.name;
}

test("a login link for someone else asks first, and Stay, focused, leaves it to use", async ({ baseURL, page }) => {
  const { me, secret, them } = await openedLink({ page, prefix: "browser-link-stay" });

  await expect(
    inPane(page).getByText(`You're logged in as @${me}. Log out and log in as @${them}?`, { exact: true }),
  ).toBeVisible();
  await expect(button(page, "Stay")).toBeFocused();

  await walk({
    page,
    steps: [{ focused: inboxHeading(page), keys: "Enter", shows: [sidebarLink({ label: me, page })] }],
  });

  await expect(page).toHaveURL(/#\/inbox$/u);
  await expect(redeemedBy(baseURL, secret)).resolves.toBe(them);
});

test("Tab to Switch and Enter logs out, ending the old session, and logs in as the link's person", async ({ page }) => {
  const { me, session, them } = await openedLink({ page, prefix: "browser-link-switch" });

  await expect(button(page, "Stay")).toBeFocused();

  await walk({ page, steps: [{ focused: button(page, "Switch"), keys: "Tab" }] });
  await page.keyboard.press("Enter");

  await expect(sidebarLink({ label: them, page })).toBeVisible();
  await expect(sidebarLink({ label: me, page })).toBeHidden();
  await expect(page).toHaveURL(/#\/inbox$/u);
  await expect(testClient({ token: session }).whoami()).rejects.toMatchObject({ code: "token_unknown" });
});

test("your own login link says so and isn't used up, and Enter goes to your inbox", async ({ baseURL, page }) => {
  const { me, secret } = await openedLink({ forMe: true, page, prefix: "browser-link-own" });

  await expect(
    inPane(page).getByRole("heading", { exact: true, level: 1, name: `You're already logged in as @${me}` }),
  ).toBeVisible();
  await expect(button(page, "Go to your inbox")).toBeFocused();

  await walk({ page, steps: [{ focused: inboxHeading(page), keys: "Enter" }] });

  await expect(redeemedBy(baseURL, secret)).resolves.toBe(me);
});
