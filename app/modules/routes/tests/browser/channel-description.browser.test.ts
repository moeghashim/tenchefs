import { adminClient, newIdentity } from "./people.ts";
import { expect, test } from "@playwright/test";
import { inPane } from "./regions.ts";
import { logInWithStream } from "./login.ts";
import { unique } from "./names.ts";

const OLD = "Burgers on Thursday.";
const NEW = "Burgers on Friday, bring buns.";

test("a channel's changed description shows in its header at once, and a cleared one goes", async ({ page }) => {
  const channel = unique("browser-described");
  const { token } = await newIdentity({ kind: "human", name: unique("browser-described-reader") });
  await adminClient().createChannel({ description: OLD, name: channel });
  await logInWithStream({ page, token, url: `/#/channels/${channel}` });

  await expect(inPane(page).getByText(OLD, { exact: true })).toBeVisible();

  await adminClient().updateChannel(channel, { description: NEW });

  await expect(inPane(page).getByText(NEW, { exact: true })).toBeVisible();

  await adminClient().updateChannel(channel, { description: null });

  await expect(inPane(page).getByText(NEW, { exact: true })).not.toBeAttached();
  await expect(inPane(page).getByRole("heading", { exact: true, level: 1, name: `#${channel}` })).toBeVisible();
});
