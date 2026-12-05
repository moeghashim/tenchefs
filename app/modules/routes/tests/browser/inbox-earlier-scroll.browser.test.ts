import type { Locator, Page, Route } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { alertSaying, inPane } from "./regions.ts";
import { test as base, expect } from "@playwright/test";
import type { MessageId } from "../../../sdk/index.ts";
import type { Person } from "./people.ts";
import { logInWithStream } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const NONE = 0;
const ONE = 1;
const BUILDS = 160;
const EARLIER_PAGE = "**/v1/inbox/history?before=*";
const LAST_OF = { four: 1, one: 111, three: 11, two: 61 } as const;

interface Mentioning {
  readonly channel: string;
  readonly poster: Person;
}

interface Reply {
  readonly build: number;
  readonly parent: MessageId;
}

async function parentOf({ channel, poster }: Mentioning, build: number): Promise<Reply> {
  const { message } = await poster.client.createMessage({ channel, text: `Build ${String(build)}` });
  return { build, parent: message.id };
}

async function repliedInTurn(mentioning: Mentioning, replies: readonly Reply[]): Promise<MessageId | null> {
  const [first = null, ...rest] = replies;
  if (first === null) {
    return null;
  }
  const { channel, poster } = mentioning;
  const { message } = await poster.client.createMessage({
    channel,
    replyTo: first.parent,
    text: `@${channel}-reader Build ${String(first.build)} passed`,
  });
  const last = await repliedInTurn(mentioning, rest);
  return last ?? message.id;
}

async function mentionedInThreads(mentioning: Mentioning): Promise<MessageId | null> {
  const parents = await Promise.all(
    Array.from({ length: BUILDS }, async (_unused, at) => {
      const parent = await parentOf(mentioning, at + ONE);
      return parent;
    }),
  );
  const last = await repliedInTurn(mentioning, parents);
  return last;
}

async function logInHavingReadPages(page: Page, name: string): Promise<void> {
  const channel = unique(name);
  await adminClient().createChannel({ name: channel });
  const poster = await newIdentity({ kind: "agent", name: `${channel}-poster` });
  const reader = await newIdentity({ kind: "human", name: `${channel}-reader` });
  const last = await mentionedInThreads({ channel, poster });
  if (last !== null) {
    await reader.client.ackAll(last);
  }
  await logInWithStream({ page, token: reader.token, url: "/#/inbox" });
}

function earlierRows(page: Page): Locator {
  return page.getByRole("list", { exact: true, name: "Earlier" }).getByRole("listitem");
}

function lastBuild(page: Page): Locator {
  return earlierRows(page)
    .filter({ hasText: / passed$/u })
    .last();
}

function passed(build: number): RegExp {
  return new RegExp(` Build ${String(build)} passed$`, "u");
}

function builtRow(page: Page, build: number): Locator {
  return earlierRows(page)
    .filter({ hasText: passed(build) })
    .locator("a[data-feed-row]");
}

async function scrolledToEnd(page: Page): Promise<void> {
  await lastBuild(page).scrollIntoViewIfNeeded();
}

function theEnd(page: Page): Locator {
  return page.getByText("That's everything.", { exact: true });
}

test("scrolling to the end of Earlier reads its next page, then the one after, with no button", async ({ page }) => {
  await logInHavingReadPages(page, "browser-earlier-scroll");

  await expect(lastBuild(page)).toHaveText(passed(LAST_OF.one));
  await expect(inPane(page).getByRole("button", { exact: true, name: "Show earlier" })).toHaveCount(NONE);

  await scrolledToEnd(page);

  await expect(lastBuild(page)).toHaveText(passed(LAST_OF.two));

  await scrolledToEnd(page);

  await expect(lastBuild(page)).toHaveText(passed(LAST_OF.three));
  await expect(theEnd(page)).toBeHidden();
});

test("the end of Earlier, once read to it, says That's everything.", async ({ page }) => {
  await logInHavingReadPages(page, "browser-earlier-end");
  await scrolledToEnd(page);

  await expect(lastBuild(page)).toHaveText(passed(LAST_OF.two));

  await scrolledToEnd(page);

  await expect(lastBuild(page)).toHaveText(passed(LAST_OF.three));

  await scrolledToEnd(page);

  await expect(lastBuild(page)).toHaveText(passed(LAST_OF.four));
  await expect(theEnd(page)).toBeVisible();
});

test("↓ on the last row of Earlier reads its next page, saying Loading… meanwhile, and focuses the row after", async ({
  page,
}) => {
  await logInHavingReadPages(page, "browser-earlier-down");
  const held = Promise.withResolvers<boolean>();
  await page.route(EARLIER_PAGE, async (route: Route) => {
    await held.promise;
    await route.continue();
  });
  await builtRow(page, LAST_OF.one).focus();

  await expect(page.getByText("Loading…", { exact: true })).toBeVisible();

  await page.keyboard.press("ArrowDown");

  await expect(builtRow(page, LAST_OF.one)).toBeFocused();

  held.resolve(true);

  await expect(builtRow(page, LAST_OF.one - ONE)).toBeFocused();
  await expect(page.getByText("Loading…", { exact: true })).toBeHidden();
});

test("an Earlier page that can't be read shows Retry, and Retry reads it", async ({ page }) => {
  await logInHavingReadPages(page, "browser-earlier-retry");
  let refused = false;
  await page.route(EARLIER_PAGE, async (route: Route) => {
    if (refused) {
      await route.continue();
      return;
    }
    refused = true;
    await route.fulfill({
      body: JSON.stringify({ error: { code: "unavailable", message: "Try again soon." } }),
      contentType: "application/json",
      status: 503,
    });
  });

  await scrolledToEnd(page);

  await expect(alertSaying({ page, start: "Couldn't load more (" })).toBeVisible();

  await inPane(page).getByRole("button", { exact: true, name: "Retry" }).click();

  await expect(lastBuild(page)).toHaveText(passed(LAST_OF.two));
  await expect(alertSaying({ page, start: "Couldn't load more (" })).toBeHidden();
});
