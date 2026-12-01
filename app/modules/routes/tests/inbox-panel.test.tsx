import { expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { inConversation, inPane } from "./regions.ts";
import type { CookoutClient } from "../../sdk/index.ts";
import { openWithClockStopped } from "./clock.ts";
import { subscribedReader } from "./inbox-reader.ts";

const A_BOX = [{ bottom: 1, height: 1, left: 0, right: 1, top: 0, width: 1 }];
const ROW = /re: Deploy at noon\?/u;

async function readerWithAThread(channel: string): Promise<CookoutClient> {
  const { poster, reader } = await subscribedReader(channel);
  const { message: parent } = await poster.createMessage({ channel, text: "Deploy at noon?" });
  await reader.follow(parent.id);
  await poster.createMessage({ channel, replyTo: parent.id, text: "Not yet" });
  return reader;
}

function conversationPanel(): HTMLElement | null {
  return screen.queryByRole("complementary", { name: "Conversation" });
}

function laidOut(close: () => void): () => void {
  Object.defineProperty(HTMLElement.prototype, "getClientRects", { configurable: true, value: () => A_BOX });
  return () => {
    Reflect.deleteProperty(HTMLElement.prototype, "getClientRects");
    close();
  };
}

it("with nothing selected the inbox shows no conversation panel, and selecting a row opens one", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const reader = await readerWithAThread("web-inbox-panel-none");
  const unmount = openWithClockStopped({ client: reader, hash: "#/inbox" });
  const row = await inPane().findByRole("link", { name: ROW });
  const before = conversationPanel();
  fireEvent.click(row);
  const opened = await inConversation().findByText("Not yet");

  expect([before, opened.textContent]).toStrictEqual([null, "Not yet"]);

  unmount();
});

async function backFromTheReplyBox(): Promise<void> {
  fireEvent.click(await inPane().findByRole("link", { name: ROW }));
  const box = await inConversation().findByRole("textbox");
  box.focus();
  fireEvent.click(inConversation().getByRole("link", { name: "Back to the inbox" }));
}

it("the back link closes the panel, and focus that was in it lands on the row in the list", {
  timeout: 10_000,
}, async () => {
  expect.hasAssertions();

  const reader = await readerWithAThread("web-inbox-panel-back");
  const close = laidOut(openWithClockStopped({ client: reader, hash: "#/inbox" }));
  await backFromTheReplyBox();
  await waitFor(() => {
    expect(conversationPanel()).toBeNull();
  });
  const row = within(screen.getByRole("main")).getByRole("link", { name: ROW });
  await waitFor(() => {
    expect(globalThis.document.activeElement).toBe(row);
  });

  close();
});
