import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { inPane, inThread } from "./regions.ts";
import type { MessageId } from "../../../sdk/index.ts";
import { expect } from "@playwright/test";
import { hillsPng } from "../../../testing/index.ts";
import { logInWithStream } from "./login.ts";
import { unique } from "./names.ts";

const LEFT = "ArrowLeft";
const PARENT = "The parent, with [a link](https://example.com/runbook) and @admin.";
const RICH = [
  PARENT,
  "",
  "```ts",
  "const shipped = true;",
  "```",
  "",
  "| Step | Owner |",
  "| - | - |",
  "| Ship | Ada |",
];
const REPLY = "The reply.";
const TITLE = "Shipping plan";
const NOTES = "notes";
const NO_MORE_REPLIES = 0;

interface Seeded {
  readonly channel: string;
  readonly parent: MessageId;
  readonly reply: MessageId;
  readonly token: string;
}

interface Seeding {
  readonly name: string;
  readonly closed?: boolean;
  readonly replies?: number;
}

async function laterReplies(channel: string, parent: MessageId, count: number): Promise<void> {
  await Promise.all(
    [...Array.from({ length: count }).keys()].map(async (made) => {
      await adminClient().createMessage({ channel, replyTo: parent, text: `Later reply ${String(made)}.` });
    }),
  );
}

async function richParent(channel: string): Promise<MessageId> {
  const { message } = await adminClient().createMessage({
    attachments: [
      { bytes: hillsPng(), name: "hills.png" },
      { bytes: new TextEncoder().encode(NOTES), name: "notes.txt" },
    ],
    channel,
    text: RICH.join("\n"),
  });
  return message.id;
}

interface Finishing {
  readonly channel: string;
  readonly closed: boolean;
  readonly parent: MessageId;
}

async function titledAndCarriedOn({ channel, closed, parent }: Finishing): Promise<void> {
  await adminClient().setThreadTitle(parent, TITLE);
  await adminClient().createMessage({ channel, text: "The newest." });
  if (closed) {
    await adminClient().closeThread(parent);
  }
}

async function seeded({ closed = false, name, replies = NO_MORE_REPLIES }: Seeding): Promise<Seeded> {
  const channel = unique(name);
  await adminClient().createChannel({ name: channel });
  const parent = await richParent(channel);
  const { message: reply } = await adminClient().createMessage({ channel, replyTo: parent, text: REPLY });
  await laterReplies(channel, parent, replies);
  await adminClient().react(reply.id, "thumbs_up");
  await titledAndCarriedOn({ channel, closed, parent });
  const { token } = await newIdentity({ kind: "human", name: `${channel}-reader` });
  return { channel, parent, reply: reply.id, token };
}

function inChannelFeed(page: Page, text: string): Locator {
  return inPane(page).getByRole("feed", { exact: true, name: "Messages" }).getByRole("article").filter({
    hasText: text,
  });
}

function channelMessage(page: Page): Locator {
  return inChannelFeed(page, "The parent, with");
}

function parentInThread(page: Page): Locator {
  return inThread(page).getByRole("article", { exact: true, name: "Parent message" });
}

function replyInThread(page: Page): Locator {
  return inThread(page).getByRole("feed", { exact: true, name: "Replies" }).getByRole("article").filter({
    hasText: REPLY,
  });
}

function replyBox(page: Page): Locator {
  return inThread(page).getByRole("textbox", { exact: true, name: "Reply" });
}

interface Linking {
  readonly page: Page;
  readonly address: string;
}

async function byLink({ address, page }: Linking): Promise<void> {
  await page.goto(address);

  await expect(replyInThread(page)).toBeVisible();
}

interface Pasting {
  readonly page: Page;
  readonly name: string;
}

async function pastedLink({ name, page }: Pasting): Promise<void> {
  const { channel, parent, token } = await seeded({ name });
  await logInWithStream({ page, token });
  await byLink({ address: `/#/channels/${channel}/threads/${String(parent)}`, page });
}

interface Hovering {
  readonly message: Locator;
  readonly button: Locator;
}

async function hovered({ button, message }: Hovering): Promise<void> {
  await expect(async () => {
    await message.hover();

    await expect(button).toBeVisible({ timeout: 1000 });
  }).toPass();

  await button.focus();
}

function onReplyHoverBar(name: string): (page: Page) => Promise<void> {
  return async (page) => {
    const reply = replyInThread(page);
    await hovered({ button: reply.getByRole("button", { exact: true, name }), message: reply });
  };
}

async function focusedOn(target: Locator): Promise<void> {
  await target.focus();

  await expect(target).toBeFocused();
}

async function wentBackToChannel(page: Page): Promise<void> {
  await page.keyboard.press(LEFT);

  await expect(channelMessage(page)).toBeFocused();
  await expect(channelMessage(page)).toHaveAttribute("aria-current", "true");
}

async function wentPastTheFold(page: Page): Promise<void> {
  await page.keyboard.press(LEFT);

  await expect(inChannelFeed(page, "The newest.")).toBeFocused();
}

interface Row {
  readonly target: string;
  readonly focus: (page: Page) => Promise<void>;
}

export {
  LEFT,
  TITLE,
  type Row,
  byLink,
  channelMessage,
  focusedOn,
  hovered,
  onReplyHoverBar,
  parentInThread,
  pastedLink,
  replyBox,
  replyInThread,
  seeded,
  wentBackToChannel,
  wentPastTheFold,
};
