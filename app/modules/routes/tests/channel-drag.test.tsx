import { channelLink, groupedReader, header, sectionsOf, showsIn } from "./section-reader.ts";
import { expect, it } from "vitest";
import { adminClient } from "./identities.ts";
import { fireEvent } from "@testing-library/react";
import { inSidebar } from "./regions.ts";
import { openAt } from "./render.tsx";

interface Carried {
  readonly types: readonly string[];
  readonly clearData: () => void;
  readonly getData: (type: string) => string;
  readonly setData: (type: string, data: string) => void;
}

function carrying(link: string): Carried {
  const held = new Map([["text/uri-list", link]]);
  return {
    clearData: () => {
      held.clear();
    },
    getData: (type) => held.get(type) ?? "",
    setData: (type, data) => {
      held.set(type, data);
    },
    get types() {
      return [...held.keys()];
    },
  };
}

function dragged(link: () => HTMLElement): Carried {
  const dataTransfer = carrying(link().getAttribute("href") ?? "");
  fireEvent.dragStart(link(), { dataTransfer });
  return dataTransfer;
}

async function draggedChannel(channel: string): Promise<Carried> {
  const link = await channelLink(channel);
  return dragged(() => link);
}

async function dropped(section: string, dataTransfer: Carried): Promise<void> {
  const target = await header(section);
  fireEvent.dragEnter(target, { dataTransfer });
  fireEvent.dragOver(target, { dataTransfer });
  fireEvent.drop(target, { dataTransfer });
}

it("dropping a channel that was just deleted on a Section says why in the sidebar", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader, work } = await groupedReader("web-drag-gone");
  const close = openAt({ client: reader, hash: "#/inbox" });
  const carried = await draggedChannel(work);
  await adminClient().deleteChannel(work);
  await dropped("Play", carried);
  const alert = await inSidebar().findByRole("alert");

  expect(alert.textContent).toBe(`Couldn't change the Section (channel_not_found): There is no channel named ${work}.`);

  close();
});

async function renamedDrag(channel: string): Promise<Carried> {
  const carried = await draggedChannel(channel);
  for (const type of carried.types) {
    carried.setData(type, "Not a channel");
  }
  return carried;
}

it("a Section takes only channels: the Members link and a made-up name change nothing", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const { play, reader, work } = await groupedReader("web-drag-other");
  const close = openAt({ client: reader, hash: "#/inbox" });
  await dropped("Play", await renamedDrag(work));
  await dropped(
    "Play",
    dragged(() => inSidebar().getByRole("link", { name: "Members" })),
  );
  await dropped("Play", await draggedChannel(work));
  await showsIn({ channels: [play, work], list: "Play" });

  await expect(sectionsOf(reader)).resolves.toStrictEqual(["Work false", `Play false ${play} ${work}`]);

  close();
});
