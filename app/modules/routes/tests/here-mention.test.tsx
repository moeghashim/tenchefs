import type { CookoutClient, Message } from "../../sdk/index.ts";
import { adminClient, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { openAt } from "./render.tsx";

async function threadIn(channel: string): Promise<Message> {
  await adminClient().createChannel({ name: channel });
  const { message } = await adminClient().createMessage({ channel, text: "Ship it?" });
  return message;
}

async function suggestedFor(label: "Message" | "Reply", text: string): Promise<HTMLElement> {
  const box = await screen.findByLabelText(label, { selector: "textarea" });
  fireEvent.change(box, { target: { value: text } });
  return screen.findByRole("listbox", { name: "Mention suggestions" });
}

async function hereReplied(channel: string): Promise<CookoutClient> {
  const parent = await threadIn(channel);
  const poster = await newIdentity({ kind: "human", name: `${channel}-poster` });
  const reader = await newIdentity({ kind: "human", name: `${channel}-reader` });
  await reader.client.follow(parent.id);
  await poster.client.createMessage({ channel, replyTo: parent.id, text: "Ship it now, @here?" });
  return reader.client;
}

it("a thread's box suggests @here, and choosing it puts @here in the reply", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { id } = await threadIn("web-here-suggested");
  const close = openAt({ client: adminClient(), hash: `#/channels/web-here-suggested/threads/${String(id)}` });
  const list = await suggestedFor("Reply", "Hey @her");
  const option = within(list).getByRole("option", { name: "here, everyone following this thread" });
  const shown = option.textContent;
  fireEvent.mouseDown(option);
  const reply = screen.getByLabelText<HTMLTextAreaElement>("Reply", { selector: "textarea" });

  expect([shown, reply.value]).toStrictEqual(["@hereEveryone following this thread", "Hey @here "]);

  close();
});

it("a channel's box doesn't suggest @here", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const channel = "web-here-channel";
  await threadIn(channel);
  await newIdentity({ kind: "human", name: "hereward" });
  const close = openAt({ client: adminClient(), hash: `#/channels/${channel}` });
  const list = await suggestedFor("Message", "Hey @her");

  expect(within(list).getByRole("option").textContent).toBe("@hereward");

  close();
});

it("a mention through @here reads 'Mentioned you via @here' and draws @here as a mention token", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const reader = await hereReplied("web-here-inbox");
  const close = openAt({ client: reader, hash: "#/inbox" });
  const list = await screen.findByRole("list", { name: "For you" });
  const row = within(list).getByRole("listitem");

  expect([
    within(row).getByRole("link", { name: /^Mentioned you via @/u }).textContent,
    within(row).getByText("@here").tagName,
  ]).toStrictEqual(["Mentioned you via @here", "MARK"]);

  close();
});
