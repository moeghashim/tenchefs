import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { expect, test } from "@playwright/test";
import { inPane, inThread } from "./regions.ts";
import type { Message } from "../../../sdk/index.ts";
import { logInToChannels } from "./login.ts";
import { unique } from "./names.ts";

const HEIGHT = 900;
const PHONE_SMALL = 320;
const PHONE = 375;
const NARROW_WINDOW = 480;
const WIDE = 1280;
const NARROW_WIDTHS = [PHONE_SMALL, PHONE, NARROW_WINDOW] as const;
const LONG_NAME = "Bartholomew Featherstonehaugh-Worthington (ticket #1149)";
const LINES_OF_ROOM = 2;
const ONE_LINE = 1;
const NO_LINES = 0;
const ONE_LINE_EACH = [ONE_LINE, ONE_LINE, ONE_LINE] as const;
const TEXT = { parent: "Header parent", reply: "Header reply" } as const;

interface Header {
  readonly name: Locator;
  readonly handle: Locator;
  readonly time: Locator;
}

interface Seen {
  readonly width: number;
  readonly header: Header;
}

interface Edges {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

interface Room {
  readonly none: number;
  readonly room: number;
}

const NOWHERE: Edges = { bottom: 0, left: 0, right: 0, top: 0 };

function agentName(): string {
  return unique("cookout-remote-agent-header");
}

async function postedThread(page: Page): Promise<Message> {
  const channel = unique("browser-header");
  const viewer = await newIdentity({ kind: "human", name: unique("browser-header-viewer") });
  const agent = await newIdentity({ displayName: LONG_NAME, kind: "agent", name: agentName() });
  await adminClient().createChannel({ name: channel });
  const { message } = await agent.client.createMessage({ channel, text: TEXT.parent });
  await agent.client.createMessage({ channel, replyTo: message.id, text: TEXT.reply });
  await logInToChannels({ page, token: viewer.token });
  return message;
}

function headerIn(region: Locator, text: string): Header {
  const article = region.getByRole("article").filter({ hasText: text });
  return {
    handle: article.getByText(`@${agentName()}`, { exact: true }),
    name: article.getByRole("link", { exact: true, name: LONG_NAME }),
    time: article.locator("time").first(),
  };
}

async function edgesOf(locator: Locator): Promise<Edges> {
  const box = await locator.boundingBox();
  if (box === null) {
    return NOWHERE;
  }
  return { bottom: box.y + box.height, left: box.x, right: box.x + box.width, top: box.y };
}

async function linesOf(locator: Locator): Promise<number> {
  const lines = await locator.evaluate(
    (element: unknown, { none, room }: Readonly<Room>) => {
      if (!(element instanceof Element)) {
        return none;
      }
      const fontSize = Number(globalThis.getComputedStyle(element).fontSize.replace("px", ""));
      const tall = Math.ceil(element.getBoundingClientRect().height / (fontSize * room));
      return Math.max(element.getClientRects().length, tall);
    },
    { none: NO_LINES, room: LINES_OF_ROOM },
  );
  return lines;
}

async function handleBelowName(header: Header): Promise<boolean> {
  const name = await edgesOf(header.name);
  const handle = await edgesOf(header.handle);
  return handle.top >= name.bottom;
}

async function timeBesideName(header: Header): Promise<boolean> {
  const name = await edgesOf(header.name);
  const time = await edgesOf(header.time);
  return time.left >= name.right && time.top < name.bottom && time.bottom > name.top;
}

async function linesOfEach(header: Header): Promise<readonly number[]> {
  const lines = [await linesOf(header.name), await linesOf(header.handle), await linesOf(header.time)];
  return lines;
}

async function expectForm(seen: Seen, twoLines: boolean): Promise<void> {
  const { header } = seen;

  await expect(header.name).toBeVisible();
  await expect
    .poll(async () => {
      const seenNow = await handleBelowName(header);
      return seenNow;
    })
    .toBe(twoLines);
  await expect
    .poll(async () => {
      const seenNow = await timeBesideName(header);
      return seenNow;
    })
    .toBe(true);
  await expect(header.time).toBeInViewport();
  await expect
    .poll(async () => {
      const seenNow = await linesOfEach(header);
      return seenNow;
    })
    .toStrictEqual(ONE_LINE_EACH);

  const time = await edgesOf(header.time);

  expect(time.right).toBeLessThanOrEqual(seen.width);
}

for (const width of NARROW_WIDTHS) {
  test(`at ${String(width)} px a message header shows its name and time on one line and the handle under them`, async ({
    page,
  }) => {
    await postedThread(page);
    await page.setViewportSize({ height: HEIGHT, width });
    await page.goto(`/#/channels/${unique("browser-header")}`);

    await expectForm({ header: headerIn(inPane(page), TEXT.parent), width }, true);
  });
}

test("at 1280 px a message header in the channel keeps one line", async ({ page }) => {
  await postedThread(page);
  await page.setViewportSize({ height: HEIGHT, width: WIDE });
  await page.goto(`/#/channels/${unique("browser-header")}`);

  await expectForm({ header: headerIn(inPane(page), TEXT.parent), width: WIDE }, false);
});

test("at 1280 px the thread panel beside the channel gives its headers the two-line form", async ({ page }) => {
  const message = await postedThread(page);
  await page.setViewportSize({ height: HEIGHT, width: WIDE });
  await page.goto(`/#/channels/${unique("browser-header")}/threads/${String(message.id)}`);

  await expect(inThread(page)).toContainText(TEXT.reply);

  await expectForm({ header: headerIn(inThread(page), TEXT.reply), width: WIDE }, true);
});
