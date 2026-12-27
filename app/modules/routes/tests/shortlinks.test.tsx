import type { CookoutClient, ListChannelsResponse, MessageId } from "../../sdk/index.ts";
import { expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { idOf, postedIn } from "./feed.ts";
import { inPane, inSidebar, inThread } from "./regions.ts";
import type { Posted } from "./feed.ts";
import { answering } from "./answering.ts";
import { openAt } from "./render.tsx";
import { watched } from "./watched.ts";

const DAY = "Which day?";
const SECRET = "The secret plan";
const LINKING = /^Moved to/u;

interface Opened {
  readonly posted: Posted;
  readonly close: () => Promise<void>;
}

interface Shown {
  readonly text: string;
  readonly links: readonly string[];
}

async function opened(posted: Posted, client: CookoutClient = posted.reader): Promise<Opened> {
  const { live, stream } = watched(client);
  const unmount = openAt({ client, hash: `#/channels/${posted.channel}`, live });
  const events = await stream;
  await inSidebar().findByRole("link", { name: `#${posted.channel}` });
  return {
    close: async () => {
      unmount();
      await events.close();
    },
    posted,
  };
}

function shortlink(posted: Posted, text: string): string {
  return `#${posted.channel}/${String(idOf({ posted, text }))}`;
}

async function linkPosted(posted: Posted, to: string): Promise<void> {
  await posted.poster.createMessage({ channel: posted.channel, text: `Moved to ${to}` });
}

async function linkedTo(channel: string, text: string): Promise<Opened> {
  const posted = await postedIn({ channel, closed: [], texts: [text] });
  await linkPosted(posted, shortlink(posted, text));
  const board = await opened(posted);
  return board;
}

async function chipNamed(name: string): Promise<HTMLElement> {
  const chip = await inPane().findByRole("link", { name });
  return chip;
}

async function linkingShown(): Promise<Shown> {
  const element = await inPane().findByText(LINKING);
  const links: string[] = [];
  for (const link of element.querySelectorAll("a")) {
    links.push(link.textContent);
  }
  return { links, text: element.textContent };
}

function struckIn(name: string): readonly string[] {
  const struck: string[] = [];
  for (const element of inPane().getByRole("link", { name }).querySelectorAll("s")) {
    struck.push(element.textContent);
  }
  return struck;
}

it("a Shortlink shows as a chip with the Thread's title, and clicking it opens the Thread", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { close, posted } = await linkedTo("shortlink-titled", DAY);
  await posted.poster.setThreadTitle(idOf({ posted, text: DAY }), "Release day");

  fireEvent.click(await chipNamed("Release day"));
  await inThread().findByText(DAY);

  expect(globalThis.location.hash).toBe(`#/channels/shortlink-titled/threads/${String(idOf({ posted, text: DAY }))}`);

  await close();
});

it("a Shortlink to an untitled Thread shows the first line of its top-level message, without its Markdown", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { close } = await linkedTo("shortlink-untitled", "Which **day**?\nAny but Monday.");
  await chipNamed(DAY);

  await expect(linkingShown()).resolves.toStrictEqual({ links: [DAY], text: `Moved to ${DAY}` });

  await close();
});

it("a Shortlink to a Thread whose first line has no words shows the Shortlink itself", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const text = "```\nexit 1\n```";
  const { close, posted } = await linkedTo("shortlink-wordless", text);
  const written = shortlink(posted, text);

  await expect(chipNamed(written)).resolves.toHaveProperty("textContent", written);

  await close();
});

it("a Shortlink's chip is struck through once its Thread is closed, and not before", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { close, posted } = await linkedTo("shortlink-closed", DAY);
  await chipNamed(DAY);

  expect(struckIn(DAY)).toStrictEqual([]);

  await posted.poster.closeThread(idOf({ posted, text: DAY }));

  await vi.waitFor(() => {
    expect(struckIn(DAY)).toStrictEqual([DAY]);
  });

  await close();
});

it("a Shortlink's chip shows its Thread's title as it is set, changed and cleared", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { close, posted } = await linkedTo("shortlink-retitled", DAY);
  await chipNamed(DAY);
  async function shownTitled(title: string, shown: string): Promise<void> {
    await posted.poster.setThreadTitle(idOf({ posted, text: DAY }), title);

    await expect(chipNamed(shown)).resolves.toHaveProperty("textContent", shown);
  }

  await shownTitled("Release day", "Release day");
  await shownTitled("Launch day", "Launch day");
  await shownTitled("", DAY);

  await close();
});

it("a Shortlink goes back to plain text when its Thread is deleted while it shows", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { close, posted } = await linkedTo("shortlink-deleted", DAY);
  await chipNamed(DAY);

  await posted.poster.deleteMessage(idOf({ posted, text: DAY }));

  await vi.waitFor(async () => {
    await expect(linkingShown()).resolves.toStrictEqual({ links: [], text: `Moved to ${shortlink(posted, DAY)}` });
  });

  await close();
});

interface Unseen {
  readonly channel: string;
  readonly written: string;
  readonly why: string;
}

it.each<Unseen>([
  { channel: "shortlink-gone", why: "a Thread that doesn't exist", written: "999999" },
  { channel: "shortlink-zero", why: "an ID no message has", written: "0" },
])("a Shortlink to $why stays plain text", { timeout: 5000 }, async ({ channel, written }) => {
  expect.hasAssertions();

  const posted = await postedIn({ channel, closed: [], texts: [DAY] });
  const to = `#${channel}/${written}`;
  await linkPosted(posted, `${to} from ${shortlink(posted, DAY)}`);
  const { close } = await opened(posted);
  await chipNamed(DAY);

  await expect(linkingShown()).resolves.toStrictEqual({ links: [DAY], text: `Moved to ${to} from ${DAY}` });

  await close();
});

async function shownOnceRead(posted: Posted, to: string): Promise<Shown> {
  await linkPosted(posted, to);
  const { answered, client } = answering(posted.reader);
  const { close } = await opened(posted, client);
  await answered("getThreadSummary");
  const shown = await linkingShown();
  await close();
  return shown;
}

it("a Shortlink to a reply stays plain text", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const channel = "shortlink-reply";
  const posted = await postedIn({ channel, closed: [], texts: [DAY] });
  const replyTo = idOf({ posted, text: DAY });
  const { message } = await posted.poster.createMessage({ channel, replyTo, text: "Friday." });
  const to = `#${channel}/${String(message.id)}`;

  await expect(shownOnceRead(posted, to)).resolves.toStrictEqual({ links: [], text: `Moved to ${to}` });
});

it("a Shortlink that names another channel than its Thread's stays plain text", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const elsewhere = await postedIn({ channel: "shortlink-elsewhere", closed: [], texts: [DAY] });
  const posted = await postedIn({ channel: "shortlink-misnamed", closed: [], texts: [] });
  const to = `#shortlink-misnamed/${String(idOf({ posted: elsewhere, text: DAY }))}`;

  await expect(shownOnceRead(posted, to)).resolves.toStrictEqual({ links: [], text: `Moved to ${to}` });
});

function withoutChannel(client: CookoutClient, hidden: string, asked: (id: MessageId) => void): CookoutClient {
  return {
    ...client,
    getThreadSummary: async (id) => {
      asked(id);
      const summary = await client.getThreadSummary(id);
      return summary;
    },
    listChannels: async (): Promise<ListChannelsResponse> => {
      const { channels } = await client.listChannels();
      return { channels: channels.filter((channel) => channel.name !== hidden) };
    },
  };
}

it("a Shortlink into a channel missing from the reader's channel list stays plain text, and its Thread is never read", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const hidden = shortlink(await postedIn({ channel: "shortlink-secret", closed: [], texts: [SECRET] }), SECRET);
  const posted = await postedIn({ channel: "shortlink-outside", closed: [], texts: [DAY] });
  await linkPosted(posted, `${hidden} from ${shortlink(posted, DAY)}`);
  const asked = vi.fn<(id: MessageId) => void>();
  const { close } = await opened(posted, withoutChannel(posted.reader, "shortlink-secret", asked));
  await chipNamed(DAY);

  await expect(linkingShown()).resolves.toStrictEqual({ links: [DAY], text: `Moved to ${hidden} from ${DAY}` });
  expect([asked.mock.calls, screen.queryByText(SECRET)]).toStrictEqual([[[idOf({ posted, text: DAY })]], null]);

  await close();
});

it("a link to a single reply is a #channel link followed by text, not a Shortlink", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const posted = await postedIn({ channel: "shortlink-single", closed: [], texts: [DAY] });
  const to = `${shortlink(posted, DAY)}/7`;
  await linkPosted(posted, to);
  const { close } = await opened(posted);
  await chipNamed("#shortlink-single");

  await expect(linkingShown()).resolves.toStrictEqual({ links: ["#shortlink-single"], text: `Moved to ${to}` });

  await close();
});

it("a Shortlink in inline code or in a link's own text stays text", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const posted = await postedIn({ channel: "shortlink-inline", closed: [], texts: [DAY] });
  const to = shortlink(posted, DAY);
  await linkPosted(posted, `\`${to}\`, [${to}](https://example.com) or ${to}`);
  const { close } = await opened(posted);
  await chipNamed(DAY);

  await expect(linkingShown()).resolves.toStrictEqual({ links: [to, DAY], text: `Moved to ${to}, ${to} or ${DAY}` });

  await close();
});

it("a Shortlink in a code block stays text", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const posted = await postedIn({ channel: "shortlink-block", closed: [], texts: [DAY] });
  const to = shortlink(posted, DAY);
  await posted.poster.createMessage({ channel: posted.channel, text: `\`\`\`\n${to}\n\`\`\`` });
  const { close } = await opened(posted);

  const code = await inPane().findByText(to);

  expect([code.tagName, inPane().queryByRole("link", { name: DAY })]).toStrictEqual(["CODE", null]);

  await close();
});
