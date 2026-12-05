import {
  earlierOpened,
  historyInFlight,
  historyRefusedOnceAfter,
  newRow,
  postedRow,
  readThenUnread,
} from "./earlier-history.ts";
import { expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { alertSaying } from "./alerts.ts";
import { inPane } from "./regions.ts";
import { rowsOf } from "./inbox-reader.ts";

const ONE = 1;
const TWO_A_PAGE = 2;

it("earlier reads its next page on its own once its end is near, merging it into the rows it shows, until there are no more", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const channel = "web-inbox-earlier";
  const opened = await earlierOpened({ client: await readThenUnread(channel), pageSize: TWO_A_PAGE });
  const before = [rowsOf("Earlier"), screen.queryByText("That's everything.")];
  opened.scrollToEnd();
  await screen.findByText("That's everything.");

  expect([
    before,
    rowsOf("Activity"),
    rowsOf("Earlier"),
    inPane().queryByRole("button", { name: "Show earlier" }),
  ]).toStrictEqual([
    [[postedRow({ channel, text: "Three" })], null],
    [newRow({ channel, text: "Six" })],
    [postedRow({ channel, text: "Three" })],
    null,
  ]);

  opened.close();
});

it("while its end stays in view, earlier reads one page at a time, saying Loading…, until there are no more", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const history = historyInFlight(await readThenUnread("web-inbox-one-at-a-time"));
  const opened = await earlierOpened({ client: history.client, pageSize: ONE });
  history.hold();
  opened.scrollToEnd();
  const loading = await screen.findByText("Loading…");
  history.release();
  await screen.findByText("That's everything.");

  expect([loading.textContent, history.most(), screen.queryByText("Loading…")]).toStrictEqual(["Loading…", ONE, null]);

  opened.close();
});

it("an Earlier page that can't be read says why, with Retry, and Retry reads it", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const reader = historyRefusedOnceAfter({
    pages: TWO_A_PAGE,
    reader: await readThenUnread("web-inbox-earlier-retry"),
  });
  const opened = await earlierOpened({ client: reader, pageSize: TWO_A_PAGE });
  opened.scrollToEnd();
  const alert = await alertSaying("Couldn't load more (");
  const refused = alert.textContent;
  fireEvent.click(inPane().getByRole("button", { name: "Retry" }));
  await screen.findByText("That's everything.");

  expect([refused, screen.queryByText(/^Couldn't load more/u)]).toStrictEqual([
    expect.stringMatching(/^Couldn't load more \(token_missing\): /u),
    null,
  ]);

  opened.close();
});
