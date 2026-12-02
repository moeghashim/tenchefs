import type { CookoutClient, EventStream } from "../../sdk/index.ts";
import { expect, it } from "vitest";
import { inPane, inSidebar } from "./regions.ts";
import { adminClient } from "./identities.ts";
import { openAt } from "./render.tsx";
import { waitFor } from "@testing-library/react";
import { watched } from "./watched.ts";

interface Posting {
  readonly channel: string;
  readonly text: string;
}

async function postedIn({ channel, text }: Posting): Promise<void> {
  await adminClient().createChannel({ name: channel });
  await adminClient().createMessage({ channel, text });
}

async function opened(channel: string, client: CookoutClient = adminClient()): Promise<() => Promise<void>> {
  const { live, stream } = watched(client);
  const unmount = openAt({ client, hash: `#/channels/${channel}`, live });
  const events: EventStream = await stream;
  await inSidebar().findByRole("link", { name: `#${channel}` });
  return async () => {
    unmount();
    await events.close();
  };
}

function linksOf(element: unknown): readonly string[] {
  if (!(element instanceof HTMLElement)) {
    return [];
  }
  const links: string[] = [];
  for (const link of element.querySelectorAll("a")) {
    links.push(`${link.textContent} ${link.getAttribute("href") ?? ""}`);
  }
  return links;
}

function firstStarting(selector: string, start: string): Element | null {
  for (const element of inPane().element().querySelectorAll(selector)) {
    if (element.textContent.startsWith(start)) {
      return element;
    }
  }
  return null;
}

async function shownIn(selector: string, start: string): Promise<readonly string[]> {
  const links = await waitFor(() => {
    const shown = firstStarting(selector, start);
    if (shown === null) {
      throw new Error(`no ${selector} starting "${start}" yet`);
    }
    return linksOf(shown);
  });
  return links;
}

it("a step key such as petra#4 in a message renders as a link to that bot's home (BRD-15)", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  await postedIn({
    channel: "stepkey-basic",
    text: "Check petra#4 and machu#12 before merge.",
  });
  const close = await opened("stepkey-basic");

  const links = await shownIn("p", "Check petra#4");

  expect(links).toStrictEqual(["petra#4 #/bots/petra/steps/4", "machu#12 #/bots/machu/steps/12"]);

  await close();
});

it("a step key in inline code, an explicit link, a repo#issue reference, or a name that is not a bot stays plain text (BRD-15)", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  await postedIn({
    channel: "stepkey-guards",
    text: "Ignore `petra#4`, moeghashim/tensquads-platform#12, tenchefs#10, ticket#3, #4, and keep [petra#4](https://example.com).",
  });
  const close = await opened("stepkey-guards");

  const links = await shownIn("p", "Ignore");

  expect(links).toStrictEqual(["petra#4 https://example.com"]);

  await close();
});

it("a step key inside a fenced code block stays plain text (BRD-15)", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  await postedIn({
    channel: "stepkey-block",
    text: "```\npetra#4\n```",
  });
  const close = await opened("stepkey-block");

  await expect(shownIn("pre", "petra#4")).resolves.toStrictEqual([]);

  await close();
});
