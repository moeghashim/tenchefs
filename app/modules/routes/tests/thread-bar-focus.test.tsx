import type { CookoutClient, MessageId, ServerSentEvent, TopLevelMessage } from "../../sdk/index.ts";
import { expect, it } from "vitest";
import { fireEvent, waitFor } from "@testing-library/react";
import { inThread } from "./regions.ts";
import { scriptedLive } from "../../testing/web.ts";
import { subscribedReader } from "./inbox-reader.ts";
import { viewOpened } from "./view-opened.ts";

const CLOSE = "Close thread";
const REOPEN = "Reopen thread";

interface OpenThread {
  readonly close: () => void;
  readonly id: MessageId;
  readonly poster: CookoutClient;
  readonly reader: CookoutClient;
  readonly send: (...events: readonly ServerSentEvent[]) => void;
}

async function openThread(channel: string): Promise<OpenThread> {
  const { poster, reader } = await subscribedReader(channel);
  const { message } = await poster.createMessage({ channel, text: "Deploy?" });
  const { live, send } = scriptedLive();
  const hash = `#/channels/${channel}/threads/${String(message.id)}`;
  const { close } = await viewOpened({ client: reader, hash, live, waitingOn: ["getThread"] });
  return { close, id: message.id, poster, reader, send };
}

function threadEvent(parent: TopLevelMessage): ServerSentEvent {
  return { data: JSON.stringify({ parent, type: "thread" }), event: "thread" };
}

function focusedName(): string | null {
  const { activeElement } = globalThis.document;
  if (activeElement === null) {
    return null;
  }
  return activeElement.getAttribute("aria-label");
}

async function focusIsOn(name: string): Promise<void> {
  await waitFor(() => {
    expect(focusedName()).toBe(name);
  });
}

interface Pressing {
  readonly becomes: string;
  readonly name: string;
  readonly thread: Pick<OpenThread, "id" | "reader">;
}

async function pressedInBar({ becomes, name, thread }: Pressing): Promise<TopLevelMessage> {
  const button = await inThread().findByRole("button", { name });
  button.focus();
  fireEvent.click(button);
  await focusIsOn(becomes);
  const { parent } = await thread.reader.getThread(thread.id);
  return parent;
}

it("closing and at once reopening a thread keeps focus on its bar when the close is heard live late", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const thread = await openThread("web-bar-focus-late");
  const closed = await pressedInBar({ becomes: REOPEN, name: CLOSE, thread });
  const reopened = await pressedInBar({ becomes: CLOSE, name: REOPEN, thread });

  thread.send(threadEvent(closed), threadEvent(reopened));
  await focusIsOn(CLOSE);

  thread.close();
});

it("someone else closing the thread keeps focus on its bar's button", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { close, id, poster, send } = await openThread("web-bar-focus-other");
  const button = await inThread().findByRole("button", { name: CLOSE });
  button.focus();
  const { message } = await poster.closeThread(id);
  send(threadEvent(message));

  await focusIsOn(REOPEN);

  close();
});
