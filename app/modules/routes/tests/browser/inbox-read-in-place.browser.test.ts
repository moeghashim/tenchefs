import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { test as base, expect } from "@playwright/test";
import type { CookoutClient } from "../../../sdk/index.ts";
import { inPane } from "./regions.ts";
import { logInToChannels } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const WIDE = { height: 700, width: 1280 };
const MANY = 20;
const MARKED = 5;
const BELOW = 4;
const NONE = 0;
const ONE = 1;
const ROW = "a[data-feed-row]";

interface Posting {
  readonly channel: string;
  readonly poster: CookoutClient;
  readonly reader: CookoutClient;
}

async function unreadThreads(posting: Posting, count: number): Promise<void> {
  if (count > MANY) {
    return;
  }
  const { channel, poster, reader } = posting;
  const { message: parent } = await poster.createMessage({ channel, text: `Thread ${String(count)}` });
  await reader.follow(parent.id);
  await poster.createMessage({ channel, replyTo: parent.id, text: `Reply ${String(count)}` });
  await unreadThreads(posting, count + ONE);
}

function rowOf(page: Page, count: number): Locator {
  return inPane(page)
    .getByRole("listitem")
    .filter({ hasText: `Reply ${String(count)}` })
    .locator(ROW);
}

async function openedWithUnreadThreads(page: Page, channel: string): Promise<CookoutClient> {
  await adminClient().createChannel({ name: channel });
  const poster = await newIdentity({ kind: "agent", name: `${channel}-poster` });
  const reader = await newIdentity({ kind: "human", name: `${channel}-reader` });
  await unreadThreads({ channel, poster: poster.client, reader: reader.client }, ONE);
  await logInToChannels({ page, token: reader.token });
  await page.setViewportSize(WIDE);
  await page.goto("/#/inbox");

  await expect(rowOf(page, MARKED)).toBeVisible();

  return reader.client;
}

function unreadOf(reader: CookoutClient): () => Promise<number> {
  return async () => {
    const { items } = await reader.inbox();
    return items.length;
  };
}

interface Place {
  readonly index: number;
  readonly top: number;
  readonly scrolled: number;
}

const NOWHERE = -1;

function indexOf(link: unknown): number {
  const rows: readonly unknown[] = [...globalThis.document.querySelectorAll("main a[data-feed-row]")];
  return rows.indexOf(link);
}

function scrollOf(feed: unknown): number {
  if (feed instanceof Element) {
    return feed.scrollTop;
  }
  return NOWHERE;
}

function topOf(link: unknown): number {
  if (link instanceof Element) {
    return link.getBoundingClientRect().top;
  }
  return NOWHERE;
}

async function placeOf(row: Locator): Promise<Place> {
  const feed = row.page().getByRole("region", { exact: true, name: "Inbox" });
  const [index, scrolled, top] = await Promise.all([
    row.evaluate(indexOf),
    feed.evaluate(scrollOf),
    row.evaluate(topOf),
  ]);
  return { index, scrolled, top };
}

async function scrolledTo(row: Locator): Promise<Place> {
  await row.scrollIntoViewIfNeeded();
  const place = await placeOf(row);

  expect(place.scrolled).toBeGreaterThan(NONE);

  return place;
}

test("Mark read in a row's menu leaves the row, the scroll and the focus where they were", async ({ page }) => {
  const reader = await openedWithUnreadThreads(page, unique("browser-inbox-in-place-menu"));
  const row = rowOf(page, MARKED);
  const before = await scrolledTo(row);
  await row.focus();
  await page.keyboard.press("Shift+F10");
  await page.getByRole("menu").getByRole("menuitem", { exact: true, name: "Mark read" }).click();

  await expect.poll(unreadOf(reader)).toBe(MANY - ONE);
  await expect(rowOf(page, MARKED)).toBeFocused();
  expect(await placeOf(rowOf(page, MARKED))).toStrictEqual(before);
});

async function openedUnread(page: Page, reader: CookoutClient): Promise<Place> {
  const row = rowOf(page, MARKED);
  await scrolledTo(row);
  await row.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("u");

  await expect.poll(unreadOf(reader)).toBe(MANY);

  const place = await scrolledTo(row);
  return place;
}

test("Esc on an opened row marks it read and leaves the row, the scroll and the focus where they were", async ({
  page,
}) => {
  const reader = await openedWithUnreadThreads(page, unique("browser-inbox-in-place-escape"));
  const before = await openedUnread(page, reader);
  await page.keyboard.press("Escape");

  await expect.poll(unreadOf(reader)).toBe(MANY - ONE);
  await expect(rowOf(page, MARKED)).toBeFocused();
  expect(await placeOf(rowOf(page, MARKED))).toStrictEqual(before);
});

test("a row opened, read and left by e stays where it was", async ({ page }) => {
  const reader = await openedWithUnreadThreads(page, unique("browser-inbox-in-place-opened"));
  const row = rowOf(page, MARKED);
  await scrolledTo(row);
  await row.click();

  await expect.poll(unreadOf(reader)).toBe(MANY - ONE);

  const before = await scrolledTo(row);
  await page.keyboard.press("e");

  await expect(rowOf(page, BELOW)).toBeFocused();
  expect(await placeOf(rowOf(page, MARKED))).toStrictEqual(before);
});
