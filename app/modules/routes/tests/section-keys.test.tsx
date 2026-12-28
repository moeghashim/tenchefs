import { channelLink, dialogsClosed, groupedReader, header, showsHeaders, showsIn } from "./section-reader.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { openAt } from "./render.tsx";
import { subscribedReader } from "./inbox-reader.ts";

interface Press {
  readonly key: string;
  readonly shiftKey?: boolean;
}

function pressed(press: Press): void {
  fireEvent.keyDown(globalThis.document.activeElement ?? globalThis.document.body, press);
}

function pressedOn(element: Readonly<Pick<HTMLElement, "focus">>, press: Press): void {
  element.focus();
  pressed(press);
}

async function said(text: string): Promise<void> {
  await waitFor(() => {
    expect(screen.getByRole("status", { name: "Announcements" }).textContent).toBe(text);
  });
}

async function openedDialog(role: "alertdialog" | "dialog", name: string): Promise<void> {
  fireEvent.keyDown(await screen.findByRole(role, { name }), { key: "Escape" });
  await dialogsClosed();
}

it("shift+↑ and Shift+↓ on the first Section's header move it down, not up", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader } = await groupedReader("web-section-keys-first");
  const close = openAt({ client: reader, hash: "#/inbox" });
  pressedOn(await header("Work"), { key: "ArrowUp", shiftKey: true });
  await said("Work is already first");
  pressed({ key: "ArrowDown", shiftKey: true });
  await said("Work moved down");
  await showsHeaders(["Play", "Work"]);

  close();
});

it("shift+↓ and Shift+↑ on the last Section's header move it up, not down", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader } = await groupedReader("web-section-keys-last");
  const close = openAt({ client: reader, hash: "#/inbox" });
  pressedOn(await header("Play"), { key: "ArrowDown", shiftKey: true });
  await said("Play is already last");
  pressed({ key: "ArrowUp", shiftKey: true });
  await said("Play moved up");
  await showsHeaders(["Play", "Work"]);

  close();
});

it("enter on a Section's header collapses it and keeps focus there", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader } = await groupedReader("web-section-keys-enter");
  const close = openAt({ client: reader, hash: "#/inbox" });
  const work = await header("Work");
  pressedOn(work, { key: "Enter" });
  await showsIn({ channels: [], list: "Work" });
  const focused = globalThis.document.activeElement === work;

  expect([work.getAttribute("aria-expanded"), focused]).toStrictEqual(["false", true]);

  close();
});

it("on a Section's header R renames it and Delete asks to delete it", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader } = await groupedReader("web-section-dialog-keys");
  const close = openAt({ client: reader, hash: "#/inbox" });
  const work = await header("Work");
  pressedOn(work, { key: "r" });
  await openedDialog("dialog", "Rename the Section");
  pressedOn(work, { key: "Delete" });
  await openedDialog("alertdialog", "Delete the Section Work?");

  expect(work.isConnected).toBe(true);

  close();
});

it("a channel row's keys do nothing on a Section's header, nor a Section's elsewhere", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const { reader, work } = await groupedReader("web-section-scopes");
  const close = openAt({ client: reader, hash: "#/inbox" });
  pressedOn(await header("Work"), { key: "m" });
  const row = await channelLink(work);
  pressedOn(row, { key: "r" });
  pressedOn(row, { key: "Delete" });
  pressedOn(await header("New Section"), { key: "r" });

  expect([screen.queryByRole("dialog"), screen.queryByRole("alertdialog")]).toStrictEqual([null, null]);

  close();
});

it("m on a channel row says when there is no Section", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const channel = "web-section-move-none";
  const { reader } = await subscribedReader(channel);
  const close = openAt({ client: reader, hash: "#/inbox" });
  pressedOn(await channelLink(channel), { key: "m" });
  await said("No Sections yet");

  close();
});

it("m on a channel row opens Move to a Section on the one it is in", { timeout: 10_000 }, async () => {
  expect.hasAssertions();

  const { reader, work } = await groupedReader("web-section-move-key");
  const close = openAt({ client: reader, hash: "#/inbox" });
  pressedOn(await channelLink(work), { key: "m" });
  await screen.findByRole("dialog", { name: `Move #${work} to a Section` });
  const chosen = screen.getByRole("radio", { name: "Work" });
  const focused = globalThis.document.activeElement === chosen;

  expect(chosen).toHaveProperty("checked", true);
  expect(focused).toBe(true);

  close();
});
