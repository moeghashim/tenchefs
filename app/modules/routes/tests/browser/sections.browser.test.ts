import type { Browser, Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { announced, hidden, shown, walk } from "./key-walk.ts";
import { test as base, expect } from "@playwright/test";
import { inDialog, inSidebar, sidebarLink } from "./regions.ts";
import type { Person } from "./people.ts";
import type { Step } from "./key-walk.ts";
import { logInWithStream } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const DOWN = "ArrowDown";
const UP = "ArrowUp";
const SECTION_NAME = { exact: true, name: "Section name" } as const;

interface Reading {
  readonly channel: string;
  readonly other: string;
  readonly reader: Person;
}

interface Naming {
  readonly name: string;
  readonly page: Page;
}

interface Listed {
  readonly channel: string;
  readonly list: string;
  readonly page: Page;
}

interface Walking {
  readonly channel: string;
  readonly page: Page;
}

async function readerOf(prefix: string): Promise<Reading> {
  const [channel, other] = [`${prefix}-a`, `${prefix}-b`] as const;
  await adminClient().createChannel({ name: channel });
  await adminClient().createChannel({ name: other });
  const reader = await newIdentity({ kind: "human", name: `${prefix}-reader` });
  return { channel, other, reader };
}

function header({ name, page }: Naming): Locator {
  return inSidebar(page).getByRole("button", { exact: true, name });
}

function dialogNamed({ name, page }: Naming): Locator {
  return page.getByRole("dialog", { exact: true, name });
}

function channelIn({ channel, list, page }: Listed): Locator {
  return inSidebar(page).getByRole("list", { exact: true, name: list }).getByText(`#${channel}`, { exact: true });
}

async function openedAs(browser: Browser, { token }: Person): Promise<Page> {
  const page = await browser.newPage();
  await logInWithStream({ page, token });
  return page;
}

async function madeSection({ name, page }: Naming): Promise<void> {
  await header({ name: "New Section", page }).click();
  const dialog = dialogNamed({ name: "New Section", page });
  await dialog.getByRole("textbox", SECTION_NAME).fill(name);
  await dialog.getByRole("button", { exact: true, name: "Create" }).click();

  await expect(header({ name, page })).toBeVisible();
}

async function movedTo({ channel, list, page }: Listed): Promise<void> {
  await sidebarLink({ label: `#${channel}`, page }).click({ button: "right" });
  await page.getByRole("menuitem", { exact: true, name: "Move to a Section" }).click();
  const dialog = dialogNamed({ name: `Move #${channel} to a Section`, page });
  await dialog.getByRole("radio", { exact: true, name: list }).check();
  await dialog.getByRole("button", { exact: true, name: "Move" }).click();

  await expect(channelIn({ channel, list, page })).toBeVisible();
  await expect(sidebarLink({ label: `#${channel}`, page })).toBeFocused();
}

async function collapsedHolding({ channel, other, reader }: Reading, page: Page): Promise<void> {
  await reader.client.subscribe(channel);
  const { sections } = await reader.client.createSection({ name: "Work" });
  await Promise.all(
    sections.map(async ({ id }) => {
      await reader.client.placeChannel(channel, id);
      await reader.client.placeChannel(other, id);
      await reader.client.changeSection(id, { collapsed: true });
    }),
  );
  await logInWithStream({ page, token: reader.token });
}

async function markedRead({ channel, page }: Walking): Promise<void> {
  await sidebarLink({ label: `#${channel}`, page }).focus();
  await page.keyboard.press("e");
}

test("a person's Sections, and whether each is collapsed, show live in their second browser", async ({
  browser,
  page,
}) => {
  const { channel, reader } = await readerOf(unique("browser-sections-kept"));
  await logInWithStream({ page, token: reader.token });
  await madeSection({ name: "Work", page });
  const second = await openedAs(browser, reader);

  await expect(header({ name: "Work", page: second })).toHaveAttribute("aria-expanded", "true");

  await movedTo({ channel, list: "Work", page });

  await expect(channelIn({ channel, list: "Work", page: second })).toBeVisible();

  await header({ name: "Work", page }).click();

  await expect(channelIn({ channel, list: "Work", page: second })).toBeHidden();

  await second.close();
});

test("another person's sidebar doesn't change", async ({ browser, page }) => {
  const { channel, reader } = await readerOf(unique("browser-sections-own"));
  const stranger = await newIdentity({ kind: "human", name: `${channel}-stranger` });
  const theirs = await openedAs(browser, stranger);
  await logInWithStream({ page, token: reader.token });
  await madeSection({ name: "Work", page });
  await movedTo({ channel, list: "Work", page });

  await expect(channelIn({ channel, list: "Channels", page: theirs })).toBeVisible();
  await expect(header({ name: "Work", page: theirs })).toBeHidden();

  await theirs.close();
});

test("a collapsed Section still shows its unread channel, and hides it once it is read", async ({ page }) => {
  const reading = await readerOf(unique("browser-sections-unread"));
  const unread = channelIn({ channel: reading.channel, list: "Work", page });
  await collapsedHolding(reading, page);

  await expect(header({ name: "Work", page })).toHaveAttribute("aria-expanded", "false");

  await adminClient().createMessage({ channel: reading.channel, text: "Something unread." });

  await expect(unread).toBeVisible();
  await expect(channelIn({ channel: reading.other, list: "Work", page })).toBeHidden();

  await markedRead({ channel: reading.channel, page });

  await expect(unread).toBeHidden();
  await expect(inSidebar(page).locator(":focus")).toBeVisible();
});

function typed(page: Page, text: string): Step {
  return async () => {
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type(text);
  };
}

function madeAndFilled({ channel, page }: Walking): readonly Step[] {
  const row = sidebarLink({ label: `#${channel}`, page });
  const newSection = header({ name: "New Section", page });
  const placing = dialogNamed({ name: `Move #${channel} to a Section`, page });
  return [
    ["Enter", dialogNamed({ name: "New Section", page }).getByRole("textbox", SECTION_NAME)],
    typed(page, "Work"),
    ["Enter", newSection],
    shown(header({ name: "Work", page })),
    async (): Promise<void> => {
      await row.focus();
    },
    ["m", placing.getByRole("radio", { exact: true, name: "No Section" })],
    [UP, placing.getByRole("radio", { exact: true, name: "Work" })],
    ["Enter", row],
    shown(channelIn({ channel, list: "Work", page })),
  ];
}

function ordered(page: Page, names: readonly string[]): Step {
  return async () => {
    await expect(inSidebar(page).locator("button[data-section]")).toHaveText(names);
  };
}

function walkedAndMoved({ channel, page }: Walking): readonly Step[] {
  const row = sidebarLink({ label: `#${channel}`, page });
  const [play, work] = [header({ name: "Play", page }), header({ name: "Work", page })] as const;
  return [
    [UP, work],
    [UP, play],
    [UP, inSidebar(page).getByRole("link", { exact: true, name: "Members" })],
    [DOWN, play],
    [DOWN, work],
    ["Shift+ArrowUp", work],
    announced({ page, text: "Work moved up" }),
    ordered(page, ["Work", "Play"]),
    [DOWN, row],
    [DOWN, play],
    [UP, row],
    [UP, work],
    ["Enter", work],
    hidden(row),
    [DOWN, play],
    [UP, work],
    ["Enter", work],
    shown(row),
  ];
}

function renamedAndDeleted({ channel, page }: Walking): readonly Step[] {
  const projects = header({ name: "Projects", page });
  return [
    ["r", dialogNamed({ name: "Rename the Section", page }).getByRole("textbox", SECTION_NAME)],
    typed(page, "Projects"),
    ["Enter", projects],
    ["Shift+F10", page.getByRole("menuitem", { exact: true, name: "Rename" })],
    ["Escape", projects],
    ["Delete", inDialog(page).getByRole("button", { exact: true, name: "Cancel" })],
    ["Tab", inDialog(page).getByRole("button", { exact: true, name: "Delete" })],
    ["Enter", header({ name: "New Section", page })],
    hidden(projects),
    shown(channelIn({ channel, list: "Channels", page })),
  ];
}

test("Sections are made, walked, moved, collapsed, renamed and deleted by keys alone", async ({ page }) => {
  const { channel, reader } = await readerOf(unique("browser-sections-keys"));
  await reader.client.createSection({ name: "Play" });
  await logInWithStream({ page, token: reader.token });

  await expect(header({ name: "Play", page })).toBeVisible();

  await header({ name: "New Section", page }).focus();
  const walking = { channel, page };
  await walk({ page, steps: madeAndFilled(walking) });
  await walk({ page, steps: walkedAndMoved(walking) });
  await walk({ page, steps: renamedAndDeleted(walking) });

  await expect(header({ name: "Play", page })).toBeVisible();
});

test("the shortcut list names the Section keys", async ({ page }) => {
  const { reader } = await readerOf(unique("browser-sections-list"));
  await logInWithStream({ page, token: reader.token });
  await page.keyboard.press("?");
  const keys = page.getByRole("list", { exact: true, name: "Section in the sidebar" });

  await expect(keys.getByRole("listitem")).toContainText([
    "Collapse or expand it",
    "Rename it",
    "Move it up",
    "Move it down",
    "Delete it, keeping its channels",
  ]);
  await expect(page.getByText("Move it to a Section, or out of one", { exact: true })).toBeVisible();
});
