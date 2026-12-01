import { channelOpened, feedShows, olderRepliedIn } from "./thread-ordering.ts";
import { expect, it } from "vitest";
import { fireEvent } from "@testing-library/react";
import { inPane } from "./regions.ts";

it("the Load older messages button loads the next less active threads", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const texts = ["Older.", "Newer."];
  const posted = await olderRepliedIn({ channel: "web-order-older", texts });
  const close = await channelOpened({ ...posted, pageSize: 1 });
  await feedShows({ shown: ["Older."], texts });
  fireEvent.click(await inPane().findByRole("button", { name: "Load older messages" }));

  await feedShows({ shown: ["Newer.", "Older."], texts });

  close();
});
