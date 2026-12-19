import type { ClockFixtures, ClockOptions } from "./clock.ts";
import { test as base, expect } from "@playwright/test";
import { clockFixtures } from "./clock.ts";
import { inPane } from "./regions.ts";
import { logIn } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures).extend<ClockFixtures & ClockOptions>(clockFixtures);

const NEWER = "1000.0.0";
const RUNNING = "0.23.5";
const A_DAY = 1;

test.use({ ownCookoutEnv: { COOKOUT_DEV_RELEASE_VERSION: NEWER, COOKOUT_DEV_RUNNING_VERSION: RUNNING } });

test("an admin sees the update alert the daily check raises in the Inbox, with the command that updates", async ({
  ownCookout,
  page,
}) => {
  const name = unique("browser-update-admin");
  const admin = await ownCookout.newIdentity({ kind: "human", name });
  await ownCookout.admin.makeAdmin(name);
  await ownCookout.daysPass(A_DAY);
  await logIn({ page, token: admin.token, url: "/#/inbox" });

  const alerts = inPane(page).getByRole("list", { exact: true, name: "Alerts" });

  await expect(alerts.getByText(`cookout ${NEWER} is available (you run ${RUNNING})`, { exact: true })).toBeVisible();
  await expect(alerts.getByText(`Update with npm i -g @ai-hero/cookout@${NEWER}`, { exact: true })).toBeVisible();
  await expect(alerts.getByRole("link", { exact: true, name: "What's new" })).toHaveAttribute(
    "href",
    "https://github.com/mattpocock/cookout/blob/main/CHANGELOG.md#100000",
  );
});
