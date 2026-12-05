import { expect, it } from "vitest";
import { historyRefusedAfter, postAll, postedRow, readThenUnread } from "./earlier-history.ts";
import { rowsOf, subscribedReader } from "./inbox-reader.ts";
import type { CookoutClient } from "../../sdk/index.ts";
import { alertSaying } from "./alerts.ts";
import { inPane } from "./regions.ts";
import { newIdentity } from "./identities.ts";
import { openWithClockStopped } from "./clock.ts";
import { screen } from "@testing-library/react";
import { testAgentDisplayName } from "../../testing/index.ts";

const NONE = 0;

function answeredWith<Answer>(answer: Answer): () => Promise<Answer> {
  return async () => {
    const answered = await Promise.resolve(answer);
    return answered;
  };
}

async function readElsewhere(channel: string): Promise<CookoutClient> {
  const { poster, reader } = await subscribedReader(channel);
  const last = await postAll({ channel, poster, texts: ["One"] });
  const [inbox, positions] = await Promise.all([reader.inbox(), reader.readPositions()]);
  await reader.ack(last);
  return {
    ...reader,
    inbox: answeredWith(inbox),
    readPositions: answeredWith(positions),
  };
}

it("an Earlier that can't be read at first says why", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const reader = await readThenUnread("web-inbox-earlier-refused");
  const unmount = openWithClockStopped({ client: historyRefusedAfter({ pages: NONE, reader }), hash: "#/inbox" });
  const first = await alertSaying("Couldn't load what you've read (");

  expect(first.textContent).toMatch(/^Couldn't load what you've read \(token_missing\): /u);

  unmount();
});

it("with nothing in it, the inbox says it is all caught up and nothing is read yet", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { client } = await newIdentity({ kind: "agent", name: "web-inbox-empty-reader" });
  const unmount = openWithClockStopped({ client, hash: "#/inbox" });

  await screen.findByText("Nothing read yet.");

  expect(screen.getByText("You're all caught up.")).toBeDefined();
  expect(screen.queryByRole("list", { name: "Activity" })).toBeNull();

  unmount();
});

it("an item read in another session after the inbox loaded stays in Activity, not Earlier, until it hears so", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const channel = "web-inbox-read-elsewhere";
  const unmount = openWithClockStopped({ client: await readElsewhere(channel), hash: "#/inbox" });
  await screen.findByRole("list", { name: "Earlier" });
  await inPane().findByRole("link", { name: testAgentDisplayName(`${channel}-poster`) });

  expect([rowsOf("Activity"), rowsOf("Earlier")]).toStrictEqual([[postedRow({ channel, text: "One" })], []]);

  unmount();
});
