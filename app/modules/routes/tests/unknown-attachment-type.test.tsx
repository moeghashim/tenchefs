import type { Attachment, CookoutClient, NewAttachment, TopLevelMessage } from "../../sdk/index.ts";
import { clipWebm, hillsPng, toneWav } from "../../testing/index.ts";
import { expect, it } from "vitest";
import { adminClient } from "./identities.ts";
import { inPane } from "./regions.ts";
import { openWithClockStopped } from "./clock.ts";
import { postedWithFiles } from "./attachment-posts.ts";
import { within } from "@testing-library/react";

const PHOTO: NewAttachment = { bytes: hillsPng(), name: "hills.avif" };
const NOTES: NewAttachment = { bytes: new TextEncoder().encode("the notes"), name: "notes.txt" };
const CLIP: NewAttachment = { bytes: clipWebm(), name: "demo.mov" };
const TONE: NewAttachment = { bytes: toneWav(), name: "tone.flac" };
const NEWER_TYPES = new Map<string, Partial<Attachment>>([
  [PHOTO.name, { contentType: "image/avif" }],
  [NOTES.name, { contentType: "text/plain" }],
  [CLIP.name, { mediaType: "video/quicktime" }],
  [TONE.name, { mediaType: "audio/flac" }],
]);

function fromNewerServer(message: TopLevelMessage): TopLevelMessage {
  const attachments: Attachment[] = [];
  for (const attachment of message.attachments ?? []) {
    attachments.push({ ...attachment, ...NEWER_TYPES.get(attachment.name) });
  }
  return { ...message, attachments };
}

function newerServersClient(): CookoutClient {
  const client = adminClient();
  return {
    ...client,
    listMessages: async (channel, query) => {
      const page = await client.listMessages(channel, query);
      return { ...page, messages: page.messages.map((message) => fromNewerServer(message)) };
    },
  };
}

function downloads(): readonly string[] {
  const links: string[] = [];
  for (const link of inPane().getAllByRole("link", { name: /hills\.avif|notes\.txt|demo\.mov|tone\.flac/u })) {
    links.push(`${link.getAttribute("download") ?? ""} ${link.getAttribute("href") ?? ""}`);
  }
  return links;
}

it("an attachment of a content type the web app doesn't know shows as a download chip, even an image's", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const channel = "web-attachments-unknown";
  await adminClient().createChannel({ name: channel });
  const { attachments = [] } = await postedWithFiles({
    attachments: [PHOTO, NOTES],
    channel,
    client: adminClient(),
    text: "From a newer server",
  });
  const close = openWithClockStopped({ client: newerServersClient(), hash: `#/channels/${channel}` });
  const list = await inPane().findByRole("list", { name: "Attachments" });

  expect(downloads()).toStrictEqual(attachments.map(({ id, name }) => `${name} /v1/assets/${id}`));
  expect(within(list).queryByRole("img")).toBeNull();

  close();
});

it("an attachment of a media type the web app doesn't know shows as a download chip, with no player", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const channel = "web-attachments-unknown-media";
  await adminClient().createChannel({ name: channel });
  const { attachments = [] } = await postedWithFiles({
    attachments: [CLIP, TONE],
    channel,
    client: adminClient(),
    text: "From a newer server",
  });
  const close = openWithClockStopped({ client: newerServersClient(), hash: `#/channels/${channel}` });
  const list = await inPane().findByRole("list", { name: "Attachments" });

  expect(downloads()).toStrictEqual(attachments.map(({ id, name }) => `${name} /v1/assets/${id}`));
  expect(list.querySelector("video, audio")).toBeNull();

  close();
});
