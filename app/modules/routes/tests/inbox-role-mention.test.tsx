import { expect, it } from "vitest";
import { inboxOpened, subscribedReader } from "./inbox-reader.ts";
import { screen, within } from "@testing-library/react";
import type { CookoutClient } from "../../sdk/index.ts";
import { adminClient } from "./identities.ts";
import { openAt } from "./render.tsx";

async function roleMentioned(channel: string, text: (role: string) => string): Promise<CookoutClient> {
  const role = `${channel}-team`;
  const { poster, reader } = await subscribedReader(channel);
  await adminClient().createRole({ name: role });
  await adminClient().addRoleMember(role, `${channel}-reader`);
  await poster.createMessage({ channel, text: text(role) });
  return reader;
}

async function forYouRow(): Promise<HTMLElement> {
  const list = await screen.findByRole("list", { name: "For you" });
  return within(list).getByRole("listitem");
}

it("a mention through a role reads 'Mentioned you via @role' and draws the role as a mention token", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const channel = "web-role-mention";
  const role = `${channel}-team`;
  const reader = await roleMentioned(channel, (name) => `Ship it, @${name}?`);
  const { unmount } = await inboxOpened({ author: `${channel}-poster`, reader });
  const row = await forYouRow();

  expect([
    within(row).getByRole("link", { name: /^Mentioned you via @/u }).textContent,
    within(row).getByText(`@${role}`).tagName,
  ]).toStrictEqual([`Mentioned you via @${role}`, "MARK"]);

  unmount();
});

it("a channel draws a role its message mentioned as a mention token with no profile link", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const channel = "web-role-token";
  const role = `${channel}-team`;
  const reader = await roleMentioned(channel, (name) => `Ship it, @${name}? Not @${channel}-nobody.`);
  const close = openAt({ client: reader, hash: `#/channels/${channel}` });
  const token = await screen.findByText(`@${role}`);

  expect([token.tagName, token.closest("a"), screen.queryByText(`@${channel}-nobody`)]).toStrictEqual([
    "MARK",
    null,
    null,
  ]);

  close();
});
