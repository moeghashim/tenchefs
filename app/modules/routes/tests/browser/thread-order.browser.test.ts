import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { expect, test } from "@playwright/test";
import type { CookoutClient } from "../../../sdk/index.ts";
import { inPane } from "./regions.ts";
import { logInWithStream } from "./login.ts";
import { unique } from "./names.ts";

const OLDER = "Older thread.";
const NEWER = "Newer thread.";
const FRESH = "Fresh thread.";

interface Opened {
  readonly channel: string;
  readonly older: number;
  readonly client: CookoutClient;
}

function threads(page: Page): Locator {
  return inPane(page)
    .getByRole("feed", { exact: true, name: "Messages" })
    .getByRole("article")
    .filter({ hasText: /(?:Older|Newer|Fresh) thread\./u });
}

async function opened(page: Page, kept: string | null = null): Promise<Opened> {
  const channel = unique("browser-thread-order");
  const reader = await newIdentity({ kind: "human", name: unique("browser-thread-order-reader") });
  await adminClient().createChannel({ name: channel });
  const { message } = await adminClient().createMessage({ channel, text: OLDER });
  await adminClient().createMessage({ channel, text: NEWER });
  if (kept !== null) {
    await page.addInitScript(
      ([key, value]) => {
        globalThis.localStorage.setItem(key, value);
      },
      [`cookout-thread-sort:${channel}`, kept] as const,
    );
  }
  await logInWithStream({ page, token: reader.token, url: `/#/channels/${channel}` });

  await expect(threads(page)).toHaveText([new RegExp(OLDER, "u"), new RegExp(NEWER, "u")]);

  return { channel, client: reader.client, older: message.id };
}

test("the channel header offers no sort menu", async ({ page }) => {
  await opened(page);

  await expect(inPane(page).getByRole("button", { exact: true, name: "Subscribe" })).toBeVisible();
  await expect(inPane(page).getByRole("button", { exact: true, name: "Sort threads" })).toBeHidden();
});

async function repliedToOlder({ channel, client, older }: Opened): Promise<void> {
  await client.createMessage({ channel, replyTo: older, text: "Re: the older one." });
}

function repliesShown(page: Page): Locator {
  return threads(page).filter({ hasText: OLDER }).getByText("1 reply", { exact: true });
}

test("a reply in the upper thread keeps its place while the channel is open", async ({ page }) => {
  const shown = await opened(page);
  await repliedToOlder(shown);

  await expect(repliesShown(page)).toBeVisible();

  await expect(threads(page)).toHaveText([new RegExp(OLDER, "u"), new RegExp(NEWER, "u")]);
});

test("a new thread lands at the bottom, under the threads shown", async ({ page }) => {
  const shown = await opened(page);
  await repliedToOlder(shown);

  await expect(repliesShown(page)).toBeVisible();

  await adminClient().createMessage({ channel: shown.channel, text: FRESH });

  await expect(threads(page)).toHaveText([new RegExp(OLDER, "u"), new RegExp(NEWER, "u"), new RegExp(FRESH, "u")]);
});

test("reopening the channel orders its threads by their latest activity again", async ({ page }) => {
  const shown = await opened(page);
  await repliedToOlder(shown);

  await expect(repliesShown(page)).toBeVisible();

  await page.goto("/#/");

  await expect(page.getByRole("list", { exact: true, name: "Channels" })).toBeVisible();

  await page.goto(`/#/channels/${shown.channel}`);

  await expect(threads(page)).toHaveText([new RegExp(NEWER, "u"), new RegExp(OLDER, "u")]);
});

test("a sort choice an older version kept in this browser changes nothing", async ({ page }) => {
  const shown = await opened(page, "posted");
  await repliedToOlder(shown);

  await expect(repliesShown(page)).toBeVisible();

  await expect(threads(page)).toHaveText([new RegExp(OLDER, "u"), new RegExp(NEWER, "u")]);
});
