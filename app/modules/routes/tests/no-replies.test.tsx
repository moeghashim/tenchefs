import { adminClient, newIdentity } from "./identities.ts";
import { authorDot, profileDot, readerOn } from "./presence.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { inDialog, inPane, inProfile } from "./regions.ts";
import { profileOpened } from "./view-opened.ts";

const NO_REPLY = "No-reply: only posts";

async function noReplyNamed(name: string): Promise<void> {
  await newIdentity({ kind: "agent", name, owner: "admin" });
  await adminClient().makeNoReply(name);
}

const ONE = 1;

function linkTo(name: string): readonly (boolean | string | null)[] {
  const link = inPane().getByRole("link", { name: `@${name}` });
  return [link.getAttribute("href"), link.querySelector(".text-muted-foreground") !== null];
}

async function isNoReplyNow(name: string): Promise<boolean> {
  const { identity } = await adminClient().getIdentity(name);
  return identity.kind === "agent" && identity.noReply === true;
}

async function pressAndConfirm(button: string, confirm: string): Promise<void> {
  fireEvent.click(await inProfile().findEnabledButton(button));
  await screen.findByRole("alertdialog");
  fireEvent.click(await inDialog().findByRole("button", { name: confirm }));
}

it("a typed @no-reply in a message links to its profile, muted, without a mention's highlight", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  await noReplyNamed("web-no-reply-link-gh");
  await newIdentity({ kind: "agent", name: "web-no-reply-link-bot", owner: "admin" });
  await adminClient().createChannel({ name: "web-no-reply-link" });
  await adminClient().createMessage({
    channel: "web-no-reply-link",
    text: "From @web-no-reply-link-gh to @web-no-reply-link-bot",
  });
  await readerOn({ hash: "#/channels/web-no-reply-link", reader: "web-no-reply-link-reader" });

  await inPane().findByRole("link", { name: "@web-no-reply-link-gh" });

  expect([linkTo("web-no-reply-link-gh"), linkTo("web-no-reply-link-bot")]).toStrictEqual([
    ["#/channels/web-no-reply-link?profile=web-no-reply-link-gh", true],
    ["#/channels/web-no-reply-link?profile=web-no-reply-link-bot", false],
  ]);
});

it("the @-suggestions never offer a no-reply agent", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  await noReplyNamed("web-no-reply-suggest-gh");
  await newIdentity({ kind: "agent", name: "web-no-reply-suggest-gbot", owner: "admin" });
  await adminClient().createChannel({ name: "web-no-reply-suggest" });
  await readerOn({ hash: "#/channels/web-no-reply-suggest", reader: "web-no-reply-suggest-reader" });

  fireEvent.change(await screen.findByLabelText("Message"), { target: { value: "Hi @web-no-reply-suggest-g" } });
  const list = await screen.findByRole("listbox", { name: "Mention suggestions" });

  await expect(within(list).findAllByRole("option")).resolves.toHaveLength(ONE);
  expect(within(list).getByRole("option").textContent).toContain("web-no-reply-suggest-gbot");
});

it("a no-reply agent's profile dot has its own colour and says it only posts", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  await noReplyNamed("web-no-reply-dot-gh");
  const { close } = await profileOpened({ client: adminClient(), name: "web-no-reply-dot-gh" });

  await expect(profileDot({ label: NO_REPLY, who: "web-no-reply-dot-gh" })).resolves.toStrictEqual({
    presence: "noReply",
    tooltip: NO_REPLY,
  });

  close();
});

it("a no-reply agent's message has its author dot in the no-reply agent's colour, saying it only posts", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { client } = await newIdentity({ kind: "agent", name: "web-no-reply-author-gh", owner: "admin" });
  await adminClient().makeNoReply("web-no-reply-author-gh");
  await adminClient().createChannel({ name: "web-no-reply-author" });
  await client.createMessage({ channel: "web-no-reply-author", text: "Posted from GitHub" });
  await readerOn({ hash: "#/channels/web-no-reply-author", reader: "web-no-reply-author-reader" });

  await expect(
    authorDot({ at: "Posted from GitHub", label: NO_REPLY, who: "web-no-reply-author-gh" }),
  ).resolves.toStrictEqual({
    presence: "noReply",
    tooltip: NO_REPLY,
  });
});

it("the profile makes an agent a no-reply agent after asking, and makes it an agent again", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  await newIdentity({ kind: "agent", name: "web-no-reply-make-gh", owner: "admin" });
  const { close } = await profileOpened({ client: adminClient(), name: "web-no-reply-make-gh" });

  await pressAndConfirm("Make no-reply", "Make @web-no-reply-make-gh a no-reply agent");
  await inProfile().findEnabledButton("Make agent again");
  const made = await isNoReplyNow("web-no-reply-make-gh");
  await pressAndConfirm("Make agent again", "Make @web-no-reply-make-gh an agent");
  await waitFor(async () => {
    await expect(isNoReplyNow("web-no-reply-make-gh")).resolves.toBe(false);
  });

  expect(made).toBe(true);

  close();
});
