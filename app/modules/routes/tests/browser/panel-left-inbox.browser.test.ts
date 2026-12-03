import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { test as base, expect } from "@playwright/test";
import { focusedOn, hovered } from "./panel-left.ts";
import { inConversation, inPane } from "./regions.ts";
import type { Row } from "./panel-left.ts";
import { logInToChannels } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const WIDE = { height: 800, width: 1280 };

async function mentioned(name: string): Promise<{ readonly address: string; readonly token: string }> {
  const channel = unique(name);
  await adminClient().createChannel({ name: channel });
  const reader = await newIdentity({ kind: "human", name: `${channel}-reader` });
  const { message } = await adminClient().createMessage({ channel, text: "Deploy at noon?" });
  const { message: reply } = await adminClient().createMessage({
    channel,
    replyTo: message.id,
    text: `@${channel}-reader see [the runbook](https://example.com/runbook).`,
  });
  await adminClient().react(reply.id, "thumbs_up");
  return { address: `#/inbox/${channel}/${String(message.id)}/messages/${String(reply.id)}`, token: reader.token };
}

function newest(page: Page): Locator {
  return inConversation(page).getByRole("article").filter({ hasText: "see the runbook" });
}

async function conversationOpened(page: Page, name: string): Promise<Locator> {
  const { address, token } = await mentioned(name);
  await logInToChannels({ page, token });
  await page.setViewportSize(WIDE);
  await page.goto(`/${address}`);

  await expect(newest(page)).toBeVisible();

  return inPane(page).locator(`a[data-feed-row][href="${address}"]`);
}

const TARGETS: readonly Row[] = [
  {
    focus: async (page) => {
      await focusedOn(newest(page));
    },
    target: "the mention",
  },
  {
    focus: async (page) => {
      await focusedOn(newest(page).getByRole("link", { exact: true, name: "the runbook" }));
    },
    target: "a link in it",
  },
  {
    focus: async (page) => {
      await focusedOn(newest(page).locator("time"));
    },
    target: "its time",
  },
  {
    focus: async (page) => {
      await focusedOn(newest(page).getByRole("button", { exact: true, name: "👍 1" }));
    },
    target: "its reaction button",
  },
  {
    focus: async (page) => {
      await hovered({
        button: newest(page).getByRole("button", { exact: true, name: "More actions" }),
        message: newest(page),
      });
    },
    target: "its hover bar's More actions button",
  },
  {
    focus: async (page) => {
      await focusedOn(inConversation(page).getByRole("link", { exact: true, name: "Open thread" }));
    },
    target: "its Open thread link",
  },
  {
    focus: async (page) => {
      await focusedOn(inConversation(page).getByRole("button", { exact: true, name: "Mark conversation read" }));
    },
    target: "its Mark read button",
  },
];

for (const [index, { focus, target }] of TARGETS.entries()) {
  test(`← on ${target} in the Inbox's conversation goes back to its row`, async ({ page }) => {
    const row = await conversationOpened(page, `browser-panel-left-inbox-${String(index)}`);
    await focus(page);
    await page.keyboard.press("ArrowLeft");

    await expect(row).toBeFocused();
  });
}
