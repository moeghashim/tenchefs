import { test as base, expect } from "@playwright/test";
import {
  byLink,
  channelMessage,
  focusedOn,
  parentInThread,
  replyInThread,
  seeded,
  wentBackToChannel,
  wentPastTheFold,
} from "./panel-left.ts";
import { inThread } from "./regions.ts";
import { logInWithStream } from "./login.ts";
import { probeFixtures } from "./probe.ts";

const test = base.extend(probeFixtures);

const MANY = 25;

test("← in the thread panel of a thread opened by t from the channel goes to its message there", async ({ page }) => {
  const { channel, token } = await seeded({ name: "browser-panel-left-t" });
  await logInWithStream({ page, token, url: `/#/channels/${channel}` });
  await channelMessage(page).focus();
  await page.keyboard.press("t");

  await expect(parentInThread(page)).toBeFocused();

  await focusedOn(inThread(page).getByRole("button", { exact: true, name: "Close thread" }));
  await wentBackToChannel(page);
});

test("← in the thread panel of a thread opened by a link to one of its replies goes to the thread's message", async ({
  page,
}) => {
  const { channel, parent, reply, token } = await seeded({ name: "browser-panel-left-linked" });
  await logInWithStream({ page, token });
  await byLink({ address: `/#/channels/${channel}/threads/${String(parent)}/messages/${String(reply)}`, page });
  await focusedOn(inThread(page).getByRole("link", { exact: true, name: "Close panel" }));

  await wentBackToChannel(page);
});

test("← on the Reopen button of a closed thread goes to the channel message after the fold holding it", async ({
  page,
}) => {
  const { channel, parent, token } = await seeded({ closed: true, name: "browser-panel-left-closed" });
  await logInWithStream({ page, token });
  await byLink({ address: `/#/channels/${channel}/threads/${String(parent)}`, page });
  await focusedOn(inThread(page).getByRole("button", { exact: true, name: "Reopen thread" }));

  await wentPastTheFold(page);
});

test("← on the closer's link in a closed thread's Closed by line goes to the channel message after the fold holding it", async ({
  page,
}) => {
  const { channel, parent, token } = await seeded({ closed: true, name: "browser-panel-left-closed-by" });
  await logInWithStream({ page, token });
  await byLink({ address: `/#/channels/${channel}/threads/${String(parent)}`, page });
  const links = inThread(page).getByRole("link", { exact: true, name: "@admin" });
  await focusedOn(links.filter({ hasNot: page.getByRole("article") }).and(links.last()));

  await wentPastTheFold(page);
});

test("← on the earlier replies button of a long, scrolled thread goes to the thread's message in the channel", async ({
  page,
}) => {
  const { channel, parent, token } = await seeded({ name: "browser-panel-left-long", replies: MANY });
  await logInWithStream({ page, token });
  await page.goto(`/#/channels/${channel}/threads/${String(parent)}`);
  const earlier = inThread(page).getByRole("button", { exact: true, name: "6 earlier replies" });
  await earlier.scrollIntoViewIfNeeded();
  await focusedOn(earlier);

  await wentBackToChannel(page);
});

test("← in the thread panel while its thread is still loading goes to the thread's message in the channel", async ({
  page,
}) => {
  const { channel, parent, token } = await seeded({ name: "browser-panel-left-loading" });
  await logInWithStream({ page, token, url: `/#/channels/${channel}` });

  await expect(channelMessage(page)).toBeVisible();

  const held = Promise.withResolvers<null>();
  await page.route(`**/v1/messages/${String(parent)}/thread`, async (route) => {
    await held.promise;
    await route.continue();
  });
  await page.goto(`/#/channels/${channel}/threads/${String(parent)}`);
  await focusedOn(inThread(page).getByRole("link", { exact: true, name: "Close panel" }));

  await expect(replyInThread(page)).not.toBeAttached();

  await wentBackToChannel(page);
  held.resolve(null);
});
