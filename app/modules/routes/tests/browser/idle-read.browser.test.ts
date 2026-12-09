import { adminClient, newIdentity } from "./people.ts";
import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { Person } from "./people.ts";
import { logInWithStream } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const PAST_IDLE = "02:01";
const PAST_THE_RULE = "00:03";
const WITHIN_MILLIS = 10_000;
const POINTER_AT = 200;

interface Asked {
  readonly channel: string;
  readonly parent: number;
  readonly asker: Person;
  readonly answerer: Person;
}

async function asked(): Promise<Asked> {
  const channel = unique("browser-idle-read");
  await adminClient().createChannel({ name: channel });
  const asker = await newIdentity({ kind: "human", name: `${channel}-bob` });
  const answerer = await newIdentity({ kind: "human", name: `${channel}-ann` });
  const { message: parent } = await asker.client.createMessage({ channel, text: "Deploy at noon?" });
  await answerer.client.createMessage({ channel, replyTo: parent.id, text: "Noon works" });
  return { answerer, asker, channel, parent: parent.id };
}

function unreadReplies({ asker, parent }: Asked): () => Promise<readonly string[]> {
  return async () => {
    const { items } = await asker.client.inbox();
    return items
      .filter((item) => item.message.kind === "reply" && item.parent.id === parent)
      .map((item) => item.message.text);
  };
}

async function threadOpenOnAClock(page: Page): Promise<Asked> {
  const thread = await asked();
  await logInWithStream({ page, token: thread.asker.token });
  await page.clock.install();
  await page.goto(`/#/channels/${thread.channel}/threads/${String(thread.parent)}`);
  await page.reload();
  return thread;
}

async function readOnce(page: Page, thread: Asked): Promise<void> {
  await expect(page.getByRole("feed", { exact: true, name: "Replies" })).toContainText("Noon works");

  await page.clock.fastForward(PAST_THE_RULE);

  await expect.poll(unreadReplies(thread), { timeout: WITHIN_MILLIS }).toStrictEqual([]);
}

async function repliedWhileIdle(page: Page, thread: Asked): Promise<void> {
  await page.clock.fastForward(PAST_IDLE);
  await thread.answerer.client.createMessage({ channel: thread.channel, replyTo: thread.parent, text: "Or at one?" });

  await expect(page.getByRole("feed", { exact: true, name: "Replies" })).toContainText("Or at one?");

  await page.clock.fastForward(PAST_THE_RULE);
}

test("a reply arriving in an open thread while the page is idle stays unread until the pointer moves", async ({
  page,
}) => {
  const thread = await threadOpenOnAClock(page);
  await readOnce(page, thread);
  await repliedWhileIdle(page, thread);

  await expect.poll(unreadReplies(thread)).toStrictEqual(["Or at one?"]);

  await page.mouse.move(POINTER_AT, POINTER_AT);
  await page.clock.fastForward(PAST_THE_RULE);

  await expect.poll(unreadReplies(thread), { timeout: WITHIN_MILLIS }).toStrictEqual([]);
});
