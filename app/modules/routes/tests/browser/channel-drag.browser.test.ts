import type { Listed, Reading } from "./section-rows.ts";
import type { Locator, Page } from "@playwright/test";
import { test as base, expect } from "@playwright/test";
import { channelIn, header, readerOf } from "./section-rows.ts";
import { inPane, inSidebar, sidebarLink } from "./regions.ts";
import type { CookoutClient } from "../../../sdk/index.ts";
import { logInWithStream } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

interface Dragging {
  readonly channel: string;
  readonly page: Page;
  readonly to: Locator;
}

interface Placing {
  readonly channel: string;
  readonly client: CookoutClient;
  readonly name: string;
}

async function sectionHolding({ channel, client, name }: Placing): Promise<void> {
  const { sections } = await client.createSection({ name });
  await Promise.all(
    sections
      .filter((section) => section.name === name)
      .map(async ({ id }) => {
        await client.placeChannel(channel, id);
      }),
  );
}

async function groupedReader(prefix: string, page: Page): Promise<Reading> {
  const reading = await readerOf(unique(prefix));
  const { client, token } = reading.reader;
  await sectionHolding({ channel: reading.other, client, name: "Work" });
  await sectionHolding({ channel: reading.channel, client, name: "Play" });
  await logInWithStream({ page, token });
  return reading;
}

async function collapsedReader(prefix: string, page: Page): Promise<Reading> {
  const reading = await groupedReader(prefix, page);
  const work = header({ name: "Work", page });
  await work.click();

  await expect(work).toHaveAttribute("aria-expanded", "false");

  return reading;
}

async function draggedOver({ channel, page, to }: Dragging): Promise<void> {
  const row = sidebarLink({ label: `#${channel}`, page });
  await row.hover();
  await page.mouse.down();
  await row.getByText(`#${channel}`, { exact: true }).hover();
  await sidebarLink({ label: "Members", page }).hover();
  await to.hover();
}

function lit(page: Page): Locator {
  return inSidebar(page).locator('[data-dropping="true"]');
}

async function lights(page: Page, zone: string): Promise<void> {
  await expect(lit(page)).toHaveText([new RegExp(`^${zone}`, "u")]);
}

async function lightsNothing(page: Page): Promise<void> {
  await expect(lit(page)).toHaveText([]);
}

async function landsIn({ channel, list, page }: Listed): Promise<void> {
  await expect(channelIn({ channel, list, page })).toBeVisible();
  await expect(sidebarLink({ label: `#${channel}`, page })).toBeFocused();
}

function placings(page: Page): readonly string[] {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/section")) {
      asked.push(request.url());
    }
  });
  return asked;
}

test("a channel dragged to the plain list leaves its Section, and dragged among another's channels joins them", async ({
  page,
}) => {
  const { channel, other } = await groupedReader("0-drag", page);
  await draggedOver({ channel, page, to: inSidebar(page).getByRole("heading", { exact: true, name: "Channels" }) });
  await lights(page, "Channels");
  await page.mouse.up();
  await landsIn({ channel, list: "Channels", page });
  await lightsNothing(page);
  await draggedOver({ channel, page, to: sidebarLink({ label: `#${other}`, page }) });
  await lights(page, "Work");
  await page.mouse.up();
  await landsIn({ channel, list: "Work", page });
});

test("a collapsed Section takes a channel dropped on its header, and a second browser follows", async ({
  browser,
  page,
}) => {
  const { channel, reader } = await collapsedReader("browser-drag-collapsed", page);
  const second = await browser.newPage();
  await logInWithStream({ page: second, token: reader.token });
  const work = header({ name: "Work", page });
  await draggedOver({ channel, page, to: work });
  await page.mouse.up();

  await expect(work).toBeFocused();

  await header({ name: "Work", page: second }).click();

  await expect(channelIn({ channel, list: "Work", page: second })).toBeVisible();
});

test("a channel dropped back in its own Section stays there, and asks the server nothing", async ({ page }) => {
  const { other } = await groupedReader("browser-drag-back", page);
  const asked = placings(page);
  await draggedOver({ channel: other, page, to: header({ name: "Work", page }) });
  await lightsNothing(page);
  await page.mouse.up();
  await page.reload();

  await expect(channelIn({ channel: other, list: "Work", page })).toBeVisible();

  expect(asked).toStrictEqual([]);
});

test("a channel dropped outside the sidebar stays where it was, and nothing opens", async ({ page }) => {
  const { channel } = await groupedReader("browser-drag-out", page);
  const before = [placings(page), page.url()];
  await draggedOver({ channel, page, to: header({ name: "Work", page }) });
  await lights(page, "Work");
  await inPane(page).hover();
  await lightsNothing(page);
  await page.mouse.up();

  await expect(channelIn({ channel, list: "Play", page })).toBeVisible();

  expect(before).toStrictEqual([[], page.url()]);
});
