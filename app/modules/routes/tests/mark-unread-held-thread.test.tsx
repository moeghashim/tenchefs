import { expect, it } from "vitest";
import { openReading, threadToRead } from "./reading.ts";
import { screen, within } from "@testing-library/react";
import type { ReadThread } from "./reading.ts";
import { choseOn } from "./menus.ts";
import { inThread } from "./regions.ts";
import { settledCalls } from "../../testing/web.ts";

const NONE = 0;
const TWO = 2;
const READ_AFTER = 2000;
const PARENT = "Deploy at noon?";
const LATEST = `Unread two in ${PARENT}`;

type Opened = Awaited<ReturnType<typeof openReading>>;

async function panelOpened(thread: ReadThread): Promise<Opened> {
  const hash = `#/channels/${thread.channel}/threads/${String(thread.parent.id)}`;
  const opened = await openReading({ hash, thread });
  await inThread().findByText(LATEST);
  await within(await screen.findByRole("feed", { name: "Messages" })).findByText(PARENT);
  return opened;
}

it("a reply marked unread within 2 s of opening its thread stays unread while the thread stays open", {
  timeout: 8000,
}, async () => {
  expect.hasAssertions();

  const opened = await panelOpened(await threadToRead("web-mark-unread-held-thread"));
  await choseOn({ message: () => inThread().getByText(LATEST), name: "Mark unread" });
  opened.advance(READ_AFTER);
  await settledCalls();

  await expect(opened.unreadAfter(NONE)).resolves.toBe(TWO);

  await opened.close();
});

it("marking a channel's message unread leaves the open thread's replies to be read after 2 s", {
  timeout: 8000,
}, async () => {
  expect.hasAssertions();

  const thread = await threadToRead("web-mark-unread-held-beside");
  const opened = await panelOpened(thread);
  await choseOn({
    message: () => within(screen.getByRole("feed", { name: "Messages" })).getByText(PARENT),
    name: "Mark unread",
  });
  opened.advance(READ_AFTER);
  const replies = await opened.read();
  const { items } = await thread.reader.inbox();

  expect([replies, items.map(({ message }) => message.id)]).toStrictEqual([NONE, [thread.parent.id]]);

  await opened.close();
});
