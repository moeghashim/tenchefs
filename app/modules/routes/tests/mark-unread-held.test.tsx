import { expect, it } from "vitest";
import { inConversation, inPane } from "./regions.ts";
import type { HandReading } from "./hand-reading.ts";
import type { ReadChannel } from "./channel-reading.ts";
import { channelToRead } from "./channel-reading.ts";
import { choseOn } from "./menus.ts";
import { handReading } from "./hand-reading.ts";
import { openWithClockStopped } from "./clock.ts";
import { settledCalls } from "../../testing/web.ts";
import { watched } from "./watched.ts";

const TWO = 2;
const A_SECOND = 1000;
const READ_AFTER = 2000;

interface Opened extends Pick<HandReading, "page"> {
  readonly close: () => Promise<void>;
  readonly unreadAfterRead: () => Promise<number>;
}

interface Marking {
  readonly hash: string;
  readonly news: ReadChannel;
  readonly region: typeof inPane;
}

async function markedUnreadEarly({ hash, news, region }: Marking): Promise<Opened> {
  const { advance, page, reading } = handReading();
  const { live, stream } = watched(news.reader);
  const unmount = openWithClockStopped({ client: news.reader, hash, live, reading });
  const events = await stream;
  await region().findByText("New one");
  advance(A_SECOND);
  await choseOn({ message: () => region().getByText("New one"), name: "Mark unread" });
  return {
    close: async () => {
      unmount();
      await events.close();
    },
    page,
    unreadAfterRead: async () => {
      advance(READ_AFTER);
      await settledCalls();
      const { items } = await news.reader.inbox();
      return items.length;
    },
  };
}

it("a message marked unread within 2 s of opening its channel stays unread while the channel stays open", {
  timeout: 8000,
}, async () => {
  expect.hasAssertions();

  const news = await channelToRead("web-mark-unread-held");
  const opened = await markedUnreadEarly({ hash: `#/channels/${news.channel}`, news, region: inPane });
  const later = await opened.unreadAfterRead();
  opened.page.blur();
  opened.page.focus();

  expect([later, await opened.unreadAfterRead()]).toStrictEqual([TWO, TWO]);

  await opened.close();
});

it("a post marked unread from its menu in an Inbox conversation stays unread while its row stays selected", {
  timeout: 8000,
}, async () => {
  expect.hasAssertions();

  const news = await channelToRead("web-mark-unread-held-inbox");
  const opened = await markedUnreadEarly({ hash: `#/inbox/${news.channel}`, news, region: inConversation });

  await expect(opened.unreadAfterRead()).resolves.toBe(TWO);

  await opened.close();
});
