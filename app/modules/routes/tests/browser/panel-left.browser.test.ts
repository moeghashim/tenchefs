import {
  TITLE,
  focusedOn,
  onReplyHoverBar,
  parentInThread,
  pastedLink,
  replyBox,
  replyInThread,
  wentBackToChannel,
} from "./panel-left.ts";
import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { Row } from "./panel-left.ts";
import { inThread } from "./regions.ts";
import { probeFixtures } from "./probe.ts";

const test = base.extend(probeFixtures);

const DRAFT = "Half a thought";

function button(name: string): (page: Page) => Promise<void> {
  return async (page) => {
    await focusedOn(inThread(page).getByRole("button", { exact: true, name }));
  };
}

function link(name: string): (page: Page) => Promise<void> {
  return async (page) => {
    await focusedOn(inThread(page).getByRole("link", { exact: true, name }));
  };
}

function clicked(text: string): (page: Page) => Promise<void> {
  return async (page) => {
    await inThread(page).getByText(text, { exact: true }).click();
  };
}

const TARGETS: readonly Row[] = [
  {
    focus: async (page) => {
      await focusedOn(parentInThread(page));
    },
    target: "the top-level message",
  },
  {
    focus: async (page) => {
      await focusedOn(replyInThread(page));
    },
    target: "a reply",
  },
  { focus: link("a link"), target: "a link" },
  { focus: link("@admin"), target: "an @mention" },
  { focus: clicked("const shipped = true;"), target: "a code block, clicked" },
  { focus: clicked("Ada"), target: "a table, clicked" },
  { focus: button("hills.png"), target: "an image" },
  { focus: link("notes.txt 5 B"), target: "an attachment" },
  {
    focus: async (page) => {
      await focusedOn(replyInThread(page).getByRole("button", { exact: true, name: "👍 1" }));
    },
    target: "a reaction button",
  },
  { focus: onReplyHoverBar("React with 👍"), target: "the hover bar's React button" },
  { focus: onReplyHoverBar("Reply"), target: "the hover bar's Reply button" },
  { focus: onReplyHoverBar("More actions"), target: "the hover bar's More actions button" },
  {
    focus: async (page) => {
      await focusedOn(replyInThread(page).locator("time"));
    },
    target: "a reply's time",
  },
  {
    focus: async (page) => {
      await focusedOn(inThread(page).getByRole("heading", { exact: true, name: TITLE }));
    },
    target: "the panel's title",
  },
  { focus: button("Edit title"), target: "the panel's Edit title button" },
  { focus: link("Close panel"), target: "the panel's Close link" },
  { focus: link("Open thread on its own"), target: "the panel's Open thread on its own link" },
  { focus: button("Close thread"), target: "the Close thread button" },
  {
    focus: async (page) => {
      await focusedOn(inThread(page));
    },
    target: "the panel itself",
  },
  {
    focus: async (page) => {
      await focusedOn(replyBox(page));
    },
    target: "the empty reply box",
  },
  {
    focus: async (page) => {
      await replyBox(page).fill(DRAFT);
      await replyBox(page).press("Home");
    },
    target: "the reply box at the first character of a draft",
  },
  { focus: button("Attach files"), target: "the reply box's Attach files button" },
  { focus: button("Send"), target: "the reply box's Send button" },
];

for (const [index, row] of TARGETS.entries()) {
  test(`← on ${row.target} in the thread panel goes to the thread's message in the channel`, async ({ page }) => {
    await pastedLink({ name: `browser-panel-left-${String(index)}`, page });
    await row.focus(page);

    await wentBackToChannel(page);
  });
}

test("← in an open More actions menu in the thread panel stays in the menu", async ({ page }) => {
  await pastedLink({ name: "browser-panel-left-menu", page });
  await onReplyHoverBar("More actions")(page);
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");

  await expect(menu).toBeVisible();

  await page.keyboard.press("ArrowLeft");

  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem").and(page.locator(":focus"))).toBeVisible();
});
