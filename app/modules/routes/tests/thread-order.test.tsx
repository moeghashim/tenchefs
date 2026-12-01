import type { CookoutEvent, MessageId } from "../../sdk/index.ts";
import { channelOpened, feedShows, olderRepliedIn, repliedTo } from "./thread-ordering.ts";
import { expect, it } from "vitest";
import type { Posted } from "./feed.ts";
import { inPane } from "./regions.ts";
import { memoryStorage } from "../../testing/web.ts";
import { postedIn } from "./feed.ts";
import { watched } from "./watched.ts";

interface LiveOrder {
  readonly heard: ReturnType<typeof watched>["heard"];
  readonly close: () => Promise<void>;
}

async function liveOpened(posted: Posted): Promise<LiveOrder> {
  const { heard, live, stream } = watched(posted.reader);
  const closePage = await channelOpened({ ...posted, live });
  const events = await stream;
  return {
    close: async () => {
      closePage();
      await events.close();
    },
    heard,
  };
}

function isMessage(id: MessageId): (event: CookoutEvent) => boolean {
  return (event) => event.type === "message" && event.message.id === id;
}

it("a channel's header offers no sort menu, Subscribe being its first button", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const posted = await postedIn({ channel: "web-order-header", closed: [], texts: ["One."] });
  const close = await channelOpened(posted);
  const subscribed = await inPane().findByRole("button", { name: "Subscribed" });

  expect([subscribed.previousElementSibling, inPane().queryByRole("button", { name: "Sort threads" })]).toStrictEqual([
    null,
    null,
  ]);

  close();
});

it("a channel lists its threads by their latest activity, and a live reply moves its thread", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const texts = ["Older.", "Newer."];
  const posted = await olderRepliedIn({ channel: "web-order-live", texts });
  const { close, heard } = await liveOpened(posted);
  await feedShows({ shown: ["Newer.", "Older."], texts });
  await heard(isMessage(await repliedTo({ posted, to: "Newer." })));

  await feedShows({ shown: ["Older.", "Newer."], texts });

  await close();
});

it("a sort choice an older version kept in this browser changes nothing", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const texts = ["Older.", "Newer."];
  const posted = await olderRepliedIn({ channel: "web-order-stale", texts });
  const storage = memoryStorage();
  storage.setItem(`cookout-thread-sort:${posted.channel}`, "posted");
  const close = await channelOpened({ ...posted, storage });

  await feedShows({ shown: ["Newer.", "Older."], texts });

  close();
});

it("closed threads still fold away, in runs that follow the activity order", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const texts = ["Done a.", "Open one.", "Done b."];
  const posted = await postedIn({ channel: "web-order-folds", closed: ["Done a.", "Done b."], texts });
  await repliedTo({ posted, to: "Open one." });
  const close = await channelOpened(posted);

  await feedShows({ shown: ["<2 closed threads>", "Open one."], texts });

  close();
});
