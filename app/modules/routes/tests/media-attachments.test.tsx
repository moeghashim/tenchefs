import { clipWebm, toneWav } from "../../testing/index.ts";
import { expect, it } from "vitest";
import { filesSupported, pendingIn, pickIn } from "./composer-files.ts";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { NewAttachment } from "../../sdk/index.ts";
import { adminClient } from "./identities.ts";
import { inPane } from "./regions.ts";
import { openWithClockStopped } from "./clock.ts";
import { postedWithFiles } from "./attachment-posts.ts";

const CLIP: NewAttachment = { bytes: clipWebm(), name: "demo.webm" };
const TONE: NewAttachment = { bytes: toneWav(), name: "tone.wav" };

interface Posted {
  readonly close: () => void;
  readonly sources: readonly string[];
}

async function opened(channel: string, text = "The demo"): Promise<Posted> {
  await adminClient().createChannel({ name: channel });
  const { attachments = [] } = await postedWithFiles({
    attachments: [CLIP, TONE],
    channel,
    client: adminClient(),
    text,
  });
  const close = openWithClockStopped({ client: adminClient(), hash: `#/channels/${channel}` });
  await inPane().findByRole("list", { name: "Attachments" });
  return { close, sources: attachments.map(({ id }) => `/v1/assets/${id}`) };
}

function attributesOf(name: string): Readonly<Record<string, string | null>> {
  const player = within(inPane().element()).getByLabelText(name);
  const shown: Record<string, string | null> = { tag: player.tagName };
  for (const attribute of ["autoplay", "controls", "playsinline", "preload", "src"]) {
    shown[attribute] = player.getAttribute(attribute);
  }
  return shown;
}

function downloads(): readonly string[] {
  const links: string[] = [];
  for (const link of inPane().getAllByRole("link", { name: /demo\.webm|tone\.wav/u })) {
    links.push(`${link.getAttribute("download") ?? ""} ${link.getAttribute("href") ?? ""}`);
  }
  return links;
}

it("a video and an audio file each show a player that never autoplays, with a download link beside it", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { close, sources } = await opened("web-media-players");
  const [clip = "", tone = ""] = sources;

  expect(attributesOf("demo.webm")).toStrictEqual({
    autoplay: null,
    controls: "",
    playsinline: "",
    preload: "metadata",
    src: clip,
    tag: "VIDEO",
  });
  expect(attributesOf("tone.wav")).toStrictEqual({
    autoplay: null,
    controls: "",
    playsinline: null,
    preload: "metadata",
    src: tone,
    tag: "AUDIO",
  });
  expect(downloads()).toStrictEqual([`demo.webm ${clip}`, `tone.wav ${tone}`]);

  close();
});

it("a video sits in the box of an image whose size isn't known", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { close } = await opened("web-media-box");
  const { height, width } = within(inPane().element()).getByLabelText("demo.webm").style;

  expect([width, height]).toStrictEqual(["300px", "200px"]);

  close();
});

it("a search result names its message's video and audio, with no player", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { close } = await opened("web-media-search", "Axolotl demo");
  fireEvent.input(await screen.findByRole("combobox", { name: "Search" }), { target: { value: "axolotl" } });
  const result = await waitFor(() =>
    within(screen.getByRole("listbox", { name: "Search results" })).getByRole("option", { name: /Axolotl/u }),
  );

  expect([
    within(result).getByRole("list", { name: "Attachments" }).textContent,
    result.querySelector("video, audio"),
  ]).toStrictEqual(["demo.webm4.2 KBtone.wav16 KB", null]);

  close();
});

it("a picked video and audio file each wait as a chip with its name, not a preview", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  await filesSupported();
  await adminClient().createChannel({ name: "web-media-compose" });
  const close = openWithClockStopped({ client: adminClient(), hash: "#/channels/web-media-compose" });
  await inPane().findByRole("form", { name: "Post to the channel" });
  pickIn({
    files: [
      { ...CLIP, type: "video/webm" },
      { ...TONE, type: "audio/wav" },
    ],
    form: "Post to the channel",
  });

  expect(pendingIn("Post to the channel")).toStrictEqual(["demo.webm4.2 KB", "tone.wav16 KB"]);

  close();
});
