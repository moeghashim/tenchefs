import {
  answeredDelete,
  askedToMove,
  channelLink,
  channelsIn,
  choseForSection,
  deletedElsewhere,
  dialogsClosed,
  groupedReader,
  header,
  headers,
  madeSection,
  movedChannel,
  refusalIn,
  renamedSection,
  sectionsOf,
  showsHeaders,
  showsIn,
  submitted,
} from "./section-reader.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { CookoutClient } from "../../sdk/index.ts";
import { adminClient } from "./identities.ts";
import { inSidebar } from "./regions.ts";
import { openAt } from "./render.tsx";
import { subscribedReader } from "./inbox-reader.ts";

const RENAME = "Rename the Section";

function sectionsDown(client: CookoutClient): CookoutClient {
  return {
    ...client,
    listSections: async () => {
      await Promise.resolve();
      throw new Error("down");
    },
  };
}

async function isOff(choice: string): Promise<boolean> {
  const item = await screen.findByRole("menuitem", { name: choice });
  return "disabled" in item.dataset;
}

async function toggled(...names: readonly string[]): Promise<void> {
  await showsHeaders(["Work", "Play"]);
  for (const name of names) {
    fireEvent.click(inSidebar().getByRole("button", { name }));
  }
}

async function keptAs(client: CookoutClient, sections: readonly string[]): Promise<void> {
  await waitFor(async () => {
    await expect(sectionsOf(client)).resolves.toStrictEqual(sections);
  });
}

it("a person makes a Section and moves a channel into it", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const channel = "web-sections-made";
  const { reader } = await subscribedReader(channel);
  const close = openAt({ client: reader, hash: "#/inbox" });
  await madeSection(" Work ");
  await movedChannel({ channel, to: "Work" });
  await showsIn({ channels: [channel], list: "Work" });
  await keptAs(reader, [`Work false ${channel}`]);

  expect(channelsIn("Channels")).not.toContain(channel);

  close();
});

it("a person moves a channel out of its Section, back to the plain list", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader, work } = await groupedReader("web-sections-out");
  const close = openAt({ client: reader, hash: "#/inbox" });
  await movedChannel({ channel: work, to: "No Section" });
  await showsIn({ channels: [], list: "Work" });

  expect(channelsIn("Channels")).toContain(work);

  close();
});

it("a Section's menu renames it and moves it, and moving up is off for the first", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader } = await groupedReader("web-sections-menu");
  const close = openAt({ client: reader, hash: "#/inbox" });
  await renamedSection({ from: "Work", to: "Projects" });
  await showsHeaders(["Projects", "Play"]);
  await choseForSection({ choice: "Move down", section: "Projects" });
  await showsHeaders(["Play", "Projects"]);
  fireEvent.contextMenu(await header("Play"));

  await expect(Promise.all([isOff("Move up"), isOff("Move down")])).resolves.toStrictEqual([true, false]);

  close();
});

it("deleting a Section asks first, then puts its channels back in the plain list", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { play, reader, work } = await groupedReader("web-sections-delete");
  const close = openAt({ client: reader, hash: "#/inbox" });
  await answeredDelete({ choice: "Cancel", section: "Work" });
  const kept = headers();
  await answeredDelete({ choice: "Delete", section: "Work" });
  await showsHeaders(["Play"]);

  expect([kept, channelsIn("Channels").includes(work)]).toStrictEqual([["Work", "Play"], true]);

  await keptAs(reader, [`Play false ${play}`]);

  close();
});

it("a collapsed Section hides its channels but the unread one and the open one", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { play, poster, reader, work } = await groupedReader("web-sections-collapsed");
  await poster.createMessage({ channel: work, text: "Unread" });
  const close = openAt({ client: reader, hash: "#/inbox" });
  await toggled("Work", "Play");
  await Promise.all([showsIn({ channels: [], list: "Play" }), showsIn({ channels: [work], list: "Work" })]);
  globalThis.location.hash = `#/channels/${play}`;
  await showsIn({ channels: [play], list: "Play" });

  await expect(sectionsOf(reader)).resolves.toStrictEqual([`Work true ${work}`, `Play true ${play}`]);

  close();
});

it("a rename the server refuses says why", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader } = await groupedReader("web-sections-refused");
  const close = openAt({ client: reader, hash: "#/inbox" });
  await header("Work");
  await deletedElsewhere(reader);
  await renamedSection({ from: "Work", to: "Projects" });

  await expect(refusalIn(RENAME)).resolves.toMatch(
    /^Couldn't rename the Section \(section_not_found\): You have no Section with the ID/u,
  );

  await submitted({ button: "Cancel", dialog: RENAME });
  await dialogsClosed();

  close();
});

it("a collapse the server refuses says why in the sidebar", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader } = await groupedReader("web-sections-stuck");
  const close = openAt({ client: reader, hash: "#/inbox" });
  await header("Work");
  await deletedElsewhere(reader);
  await toggled("Work");
  const alert = await inSidebar().findByRole("alert");

  expect(alert.textContent).toMatch(/^Couldn't change the Section \(section_not_found\)/u);

  close();
});

it("moving a channel that was just deleted says why in the dialog", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader, work } = await groupedReader("web-sections-gone");
  const close = openAt({ client: reader, hash: "#/inbox" });
  const dialog = await askedToMove(work);
  await adminClient().deleteChannel(work);
  await submitted({ button: "Move", choose: "Play", dialog });

  await expect(refusalIn(dialog)).resolves.toBe(
    `Couldn't move the channel (channel_not_found): There is no channel named ${work}.`,
  );

  close();
});

it("with no Section yet, a channel's Move to a Section is off", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const channel = "web-sections-none";
  const { reader } = await subscribedReader(channel);
  const close = openAt({ client: reader, hash: "#/inbox" });
  fireEvent.contextMenu(await channelLink(channel));

  await expect(isOff("Move to a Section")).resolves.toBe(true);

  close();
});

it("when the Sections can't load, every channel is in the plain list", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader, work } = await groupedReader("web-sections-down");
  const close = openAt({ client: sectionsDown(reader), hash: "#/inbox" });
  await channelLink(work);

  expect([channelsIn("Channels").includes(work), headers()]).toStrictEqual([true, []]);

  close();
});
