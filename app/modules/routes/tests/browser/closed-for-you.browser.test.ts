import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { test as base, expect } from "@playwright/test";
import type { MessageId } from "../../../sdk/index.ts";
import { inPane } from "./regions.ts";
import { logInWithStream } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const TEXTS = { closed: "Who brings the ice?", open: "Who brings the buns?" } as const;

async function threadOf(channel: string, text: string): Promise<MessageId> {
  const { message } = await adminClient().createMessage({ channel, text });
  await adminClient().createMessage({ channel, replyTo: message.id, text: "On it" });
  return message.id;
}

async function seeded(channel: string): Promise<string> {
  const reader = await newIdentity({ kind: "human", name: `${channel}-reader` });
  await adminClient().createChannel({ name: channel });
  await threadOf(channel, `@${channel}-reader ${TEXTS.open}`);
  const closed = await threadOf(channel, `@${channel}-reader ${TEXTS.closed}`);
  await adminClient().closeThread(closed);
  return reader.token;
}

function rowOf(page: Page, text: string): Locator {
  return inPane(page)
    .getByRole("feed", { exact: true, name: "Messages" })
    .getByRole("article")
    .filter({ hasText: text });
}

interface Look {
  readonly bar: string;
  readonly stripes: boolean;
  readonly tint: boolean;
}

async function lookOf(row: Locator): Promise<Look> {
  await expect(row).toHaveAttribute("data-for-you", "true");

  return row.evaluate((shown: unknown) => {
    if (!(shown instanceof Element)) {
      return { bar: "", stripes: false, tint: false };
    }
    const article = shown;
    function colourOf(variable: string): string {
      const probe = document.createElement("span");
      probe.style.color = `var(${variable})`;
      article.append(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    }
    const style = getComputedStyle(article);
    const barColour = (style.boxShadow.split(/,\s*(?=rgb)/u).pop() ?? "").replace(/ 2px 0px 0px 0px inset$/u, "");
    const bars: Readonly<Record<string, string>> = {
      [colourOf("--color-border")]: "border",
      [colourOf("--color-mention-bar")]: "mention-bar",
    };
    return {
      bar: bars[barColour] ?? barColour,
      stripes: style.backgroundImage.includes("repeating-linear-gradient"),
      tint: style.backgroundColor === colourOf("--color-mention-bg"),
    };
  });
}

async function opened(page: Page): Promise<void> {
  const channel = unique("browser-closed-for-you");
  const token = await seeded(channel);
  await logInWithStream({ page, token });
  await page.goto(`/#/channels/${channel}`);

  await expect(rowOf(page, TEXTS.closed)).toBeVisible();
}

test("a closed thread's message for you has the plain closed look with no bar, stripes or tint, and an open one keeps the accent bar and tint", async ({
  page,
}) => {
  await opened(page);

  expect([await lookOf(rowOf(page, TEXTS.closed)), await lookOf(rowOf(page, TEXTS.open))]).toStrictEqual([
    { bar: "none", stripes: false, tint: false },
    { bar: "mention-bar", stripes: false, tint: true },
  ]);
});
