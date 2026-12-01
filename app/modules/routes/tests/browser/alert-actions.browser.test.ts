import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import type { CookoutClient } from "../../../sdk/index.ts";
import { logIn } from "./login.ts";
import { newIdentity } from "./people.ts";
import { testClient } from "../../../testing/index.ts";
import { unique } from "./names.ts";

const NONE = 0;

async function cliSession(owner: CookoutClient, url: string): Promise<void> {
  const anonymous = testClient({ env: {}, url });
  const started = await anonymous.startLogin({ host: "alert-actions-laptop" });
  await owner.approveLogin(started.userCode);
  await anonymous.collectLogin(started.requestId);
}

async function topOf(button: Locator): Promise<number> {
  const box = await button.boundingBox();
  if (box === null) {
    return NONE;
  }
  return box.y;
}

function alertActions(page: Page, name: string): Locator {
  return page.getByRole("list", { exact: true, name: "Alerts" }).getByRole("button", { exact: true, name });
}

test("a Login alert's Revoke and Mark read sit side by side on one row", async ({ baseURL, page }) => {
  const owner = await newIdentity({ kind: "human", name: unique("alert-actions") });
  await logIn({ page, token: owner.token, url: "/#/inbox" });
  await cliSession(owner.client, baseURL ?? "");
  await page.reload();

  const revoke = alertActions(page, "Revoke");
  const markRead = alertActions(page, "Mark read");

  await expect(revoke).toBeVisible();

  const [revokeTop, markReadTop] = await Promise.all([topOf(revoke), topOf(markRead)]);

  expect(markReadTop).toBe(revokeTop);
});
