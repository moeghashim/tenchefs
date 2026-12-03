import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { expect, test } from "@playwright/test";
import { inDialog, inPane, sidebarLink } from "./regions.ts";
import type { CookoutClient } from "../../../sdk/index.ts";
import { logInWithStream } from "./login.ts";
import { unique } from "./names.ts";

const DELETE = "Delete channel";
const GONE = 0;
const ONE_THREAD = 1;
const TWO_THREADS = 2;

interface Opened {
  readonly channel: string;
  readonly person: string;
  readonly token: string;
}

interface Opening {
  readonly page: Page;
  readonly admin: boolean;
  readonly threads: number;
}

interface Shown {
  readonly page: Page;
  readonly channel: string;
}

function deleteButton(page: Page): Locator {
  return inPane(page).getByRole("button", { exact: true, name: DELETE });
}

function cancelButton(page: Page): Locator {
  return inDialog(page).getByRole("button", { exact: true, name: "Cancel" });
}

function channelLink({ channel, page }: Shown): Locator {
  return sidebarLink({ label: `#${channel}`, page });
}

function dialogTitle({ channel, page }: Shown): Locator {
  return inDialog(page).getByRole("heading", { exact: true, name: `Delete #${channel}?` });
}

async function postThreads(client: CookoutClient, channel: string, threads: number): Promise<void> {
  await Promise.all(
    Array.from({ length: threads }, async (_unused, index) => {
      await client.createMessage({ channel, text: `Thread ${String(index)}` });
    }),
  );
}

async function opened({ admin, page, threads }: Opening): Promise<Opened> {
  const channel = unique("browser-gone");
  const person = unique("browser-gone-person");
  const { token } = await newIdentity({ kind: "human", name: person });
  if (admin) {
    await adminClient().makeAdmin(person);
  }
  await adminClient().createChannel({ name: channel });
  await postThreads(adminClient(), channel, threads);
  await logInWithStream({ page, token, url: `/#/channels/${channel}` });

  await expect(inPane(page).getByRole("heading", { exact: true, level: 1, name: `#${channel}` })).toBeVisible();

  return { channel, person, token };
}

function listed(channel: string): () => Promise<boolean> {
  return async () => {
    const { channels } = await adminClient().listChannels();
    return channels.some((each) => each.name === channel);
  };
}

async function asked(shown: Shown): Promise<void> {
  await deleteButton(shown.page).click();

  await expect(dialogTitle(shown)).toBeVisible();
}

async function otherTab(page: Page, token: string): Promise<Page> {
  const other = await page.context().newPage();
  await logInWithStream({ page: other, token, url: "/#/inbox" });
  return other;
}

async function confirmed(page: Page): Promise<void> {
  await page.screenshot({ path: test.info().outputPath("channel-delete-confirm.png") });
  await inDialog(page).getByRole("button", { exact: true, name: DELETE }).click();
}

async function goneFrom(channel: string, pages: readonly Page[]): Promise<void> {
  await Promise.all(
    pages.map(async (page) => {
      await expect(channelLink({ channel, page })).toHaveCount(GONE);
    }),
  );

  await expect.poll(listed(channel)).toBe(false);
}

test("an admin deletes a channel through the confirmation, and it leaves the list in every open tab", async ({
  page,
}) => {
  const { channel, token } = await opened({ admin: true, page, threads: TWO_THREADS });
  const other = await otherTab(page, token);

  await expect(channelLink({ channel, page: other })).toBeVisible();

  await asked({ channel, page });

  await expect(inDialog(page)).toContainText("It has 2 threads, and they're deleted with it.");
  await expect(cancelButton(page)).toBeFocused();

  await confirmed(page);

  await expect(page).toHaveURL(/#\/inbox$/u);

  await goneFrom(channel, [page, other]);
});

test("Cancel and Esc close the confirmation with nothing deleted", async ({ page }) => {
  const { channel } = await opened({ admin: true, page, threads: ONE_THREAD });
  await asked({ channel, page });
  await cancelButton(page).click();

  await expect(inDialog(page)).toBeHidden();
  await expect(deleteButton(page)).toBeFocused();

  await asked({ channel, page });
  await page.keyboard.press("Escape");

  await expect(inDialog(page)).toBeHidden();
  await expect(channelLink({ channel, page })).toBeVisible();
  await expect.poll(listed(channel)).toBe(true);
});

test("a member never sees Delete channel", async ({ page }) => {
  await opened({ admin: false, page, threads: ONE_THREAD });

  await expect(inPane(page).getByRole("button", { exact: true, name: "Subscribe" })).toBeVisible();
  await expect(deleteButton(page)).toHaveCount(GONE);
});

test("a refusal shows in the confirmation and nothing changes", async ({ page }) => {
  const { channel, person } = await opened({ admin: true, page, threads: ONE_THREAD });
  await asked({ channel, page });
  await adminClient().removeAdmin(person);
  await inDialog(page).getByRole("button", { exact: true, name: DELETE }).click();

  await expect(inDialog(page).getByRole("alert")).toContainText("Couldn't delete it.");
  await expect(dialogTitle({ channel, page })).toBeVisible();

  await cancelButton(page).click();

  await expect(channelLink({ channel, page })).toBeVisible();
  await expect.poll(listed(channel)).toBe(true);
});
