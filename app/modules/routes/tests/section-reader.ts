import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { CookoutClient } from "../../sdk/index.ts";
import { chose } from "./menus.ts";
import { expect } from "vitest";
import { inSidebar } from "./regions.ts";
import { subscribedReader } from "./inbox-reader.ts";

const CHANNEL_LINK = 'a[href^="#/channels/"]';

interface Grouped {
  readonly play: string;
  readonly poster: CookoutClient;
  readonly reader: CookoutClient;
  readonly work: string;
}

interface Placing {
  readonly channel: string;
  readonly client: CookoutClient;
  readonly name: string;
}

interface Submitting {
  readonly button: string;
  readonly choose?: string;
  readonly dialog: string;
  readonly fill?: string;
}

interface Renaming {
  readonly from: string;
  readonly to: string;
}

interface Moving {
  readonly channel: string;
  readonly to: string;
}

interface Choosing {
  readonly choice: string;
  readonly section: string;
}

interface Listed {
  readonly channels: readonly string[];
  readonly list: string;
}

async function sectionHolding({ channel, client, name }: Placing): Promise<void> {
  const { sections } = await client.createSection({ name });
  const ids = sections.filter((section) => section.name === name).map((section) => section.id);
  await Promise.all(
    ids.map(async (id) => {
      await client.placeChannel(channel, id);
    }),
  );
}

async function groupedReader(prefix: string): Promise<Grouped> {
  const [play, work] = [`${prefix}-play`, `${prefix}-work`] as const;
  const { poster, reader } = await subscribedReader(play, work);
  await sectionHolding({ channel: work, client: reader, name: "Work" });
  await sectionHolding({ channel: play, client: reader, name: "Play" });
  return { play, poster, reader, work };
}

async function sectionsOf(client: CookoutClient): Promise<readonly string[]> {
  const { sections } = await client.listSections();
  return sections.map(({ channels, collapsed, name }) => [name, String(collapsed), ...channels].join(" "));
}

async function deletedElsewhere(client: CookoutClient): Promise<void> {
  const { sections } = await client.listSections();
  await Promise.all(
    sections.map(async ({ id }) => {
      await client.deleteSection(id);
    }),
  );
}

async function header(name: string): Promise<HTMLElement> {
  const found = await inSidebar().findByRole("button", { name });
  return found;
}

function headers(): readonly string[] {
  const names: string[] = [];
  for (const each of inSidebar().element().querySelectorAll("button[data-section]")) {
    names.push(each.textContent);
  }
  return names;
}

async function channelLink(channel: string): Promise<HTMLElement> {
  const link = await inSidebar().findByRole("link", { name: new RegExp(`^#${channel}(?!-)`, "u") });
  return link;
}

function channelsIn(list: string): readonly string[] {
  const names: string[] = [];
  for (const link of inSidebar().getByRole("list", { name: list }).querySelectorAll(CHANNEL_LINK)) {
    names.push((link.getAttribute("href") ?? "").replace("#/channels/", ""));
  }
  return names;
}

async function showsIn({ channels, list }: Listed): Promise<void> {
  await waitFor(() => {
    expect(channelsIn(list)).toStrictEqual(channels);
  });
}

async function showsHeaders(names: readonly string[]): Promise<void> {
  await waitFor(() => {
    expect(headers()).toStrictEqual(names);
  });
}

async function choseForSection({ choice, section }: Choosing): Promise<void> {
  fireEvent.contextMenu(await header(section));
  await chose(choice);
}

async function submitted({ button, choose, dialog: name, fill }: Submitting): Promise<void> {
  const dialog = await screen.findByRole("dialog", { name });
  if (typeof fill === "string") {
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Section name" }), { target: { value: fill } });
  }
  if (typeof choose === "string") {
    fireEvent.click(within(dialog).getByRole("radio", { name: choose }));
  }
  fireEvent.click(within(dialog).getByRole("button", { name: button }));
}

async function refusalIn(name: string): Promise<string> {
  const dialog = await screen.findByRole("dialog", { name });
  const alert = await within(dialog).findByRole("alert");
  return alert.textContent;
}

async function dialogsClosed(): Promise<void> {
  await waitFor(() => {
    expect([screen.queryByRole("dialog"), screen.queryByRole("alertdialog")]).toStrictEqual([null, null]);
  });
}

async function madeSection(name: string): Promise<void> {
  fireEvent.click(await header("New Section"));
  await submitted({ button: "Create", dialog: "New Section", fill: name });
  await header(name.trim());
}

async function renamedSection({ from, to }: Renaming): Promise<void> {
  await choseForSection({ choice: "Rename", section: from });
  await submitted({ button: "Rename", dialog: "Rename the Section", fill: to });
}

async function askedToMove(channel: string): Promise<string> {
  fireEvent.contextMenu(await channelLink(channel));
  await chose("Move to a Section");
  const name = `Move #${channel} to a Section`;
  await screen.findByRole("dialog", { name });
  return name;
}

async function movedChannel({ channel, to }: Moving): Promise<void> {
  await submitted({ button: "Move", choose: to, dialog: await askedToMove(channel) });
}

async function answeredDelete({ choice, section }: Choosing): Promise<void> {
  await choseForSection({ choice: "Delete", section });
  const asked = await screen.findByRole("alertdialog", { name: `Delete the Section ${section}?` });
  fireEvent.click(within(asked).getByRole("button", { name: choice }));
  await dialogsClosed();
}

export {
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
};
