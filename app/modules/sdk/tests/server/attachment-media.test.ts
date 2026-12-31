import { Array as Arr, Effect, Option, String as Str } from "effect";
import { TestCookout, answer, testCookout } from "../../../testing/server.ts";
import type { TestCookoutService, TestIdentity } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Attachment } from "../../index.ts";
import { requestBytes } from "../../../http/client.ts";

const FIRST = 0;
const PAGE_FIELDS = 20;
const OPAQUE = "application/octet-stream";

function bytesOf(latin1: string): Uint8Array {
  return Uint8Array.from(Str.split("")(latin1), (letter) =>
    Option.getOrElse(Str.codePointAt(FIRST)(letter), () => FIRST),
  );
}

const EBML = "\u001A\u0045\u00DF\u00A3\u009F\u0042\u0086\u0081\u0001\u0042\u00F7\u0081\u0001\u0042\u0082";
const OGG_PAGE = `OggS\u0000\u0002${Str.repeat(PAGE_FIELDS)("\u0000")}\u0001\u0013`;

interface Posted {
  readonly ann: TestIdentity;
  readonly attachment: Attachment;
}

function posted(cookout: TestCookoutService, name: string, bytes: Uint8Array): Effect.Effect<Posted> {
  return Effect.gen(function* postOne() {
    const ann = yield* cookout.createIdentity("ann", { kind: "human" });
    yield* answer(() => ann.client.createChannel({ name: "grill" }));
    yield* answer(() => ann.client.createMessage({ attachments: [{ bytes, name }], channel: "grill", text: "listen" }));
    const { messages } = yield* answer(() => ann.client.listMessages("grill"));
    const [attachment] = Arr.flatMap(messages, (message) => message.attachments ?? []);
    return { ann, attachment: Option.getOrThrow(Option.fromNullishOr(attachment)) };
  });
}

interface Served {
  readonly bytes: Uint8Array;
  readonly disposition: string;
  readonly nosniff: string | null;
  readonly policy: string | null;
  readonly type: string | null;
}

function served(cookout: TestCookoutService, { ann, attachment }: Posted): Effect.Effect<Served> {
  return Effect.map(
    answer(() =>
      requestBytes({
        baseUrl: cookout.url,
        headers: { authorization: `Bearer ${ann.token}` },
        method: "GET",
        params: { id: attachment.id },
        path: "/v1/assets/:id",
      }),
    ),
    (answered) => {
      if (!answered.ok) {
        throw new TypeError(`the download was refused: ${answered.response.text}`);
      }
      const { bytes, headers } = answered;
      const [disposition] = Str.split(";")(headers.get("content-disposition") ?? "");
      return {
        bytes,
        disposition,
        nosniff: headers.get("x-content-type-options"),
        policy: headers.get("content-security-policy"),
        type: headers.get("content-type"),
      };
    },
  );
}

it.effect.each([
  ["an MP4 named notes.txt", "notes.txt", "\u0000\u0000\u0000\u0020ftypisom\u0000\u0000\u0002\u0000", "video/mp4"],
  ["an MP4 of the mp42 brand", "clip.mp4", "\u0000\u0000\u0000\u0018ftypmp42\u0000\u0000\u0000\u0000", "video/mp4"],
  ["a WebM", "clip.webm", `${EBML}\u0084webm\u0042\u0087\u0081\u0004`, "video/webm"],
  ["an MP3 with an ID3 tag", "song.mp3", "ID3\u0004\u0000\u0000\u0000\u0000\u0000\u0023TSSE", "audio/mpeg"],
  ["an MP3 that starts at a frame", "song.mp3", "\u00FF\u00FB\u0090\u0064\u0000", "audio/mpeg"],
  ["an M4A", "voice.m4a", "\u0000\u0000\u0000\u001CftypM4A \u0000\u0000\u0002\u0000", "audio/mp4"],
  ["an Ogg Opus file", "voice.ogg", `${OGG_PAGE}OpusHead\u0001`, "audio/ogg"],
  ["an Ogg Vorbis file", "voice.ogg", `${OGG_PAGE}\u0001vorbis`, "audio/ogg"],
  ["a WAV", "beep.wav", "RIFF\u0024\u0000\u0000\u0000WAVEfmt ", "audio/wav"],
] as const)("%s is video or audio by its content, served inline as that type", ([, name, content, type]) =>
  Effect.gen(function* mediaByContent() {
    const cookout = yield* TestCookout;
    const bytes = bytesOf(content);
    const one = yield* posted(cookout, name, bytes);
    const { id } = one.attachment;
    const answered = yield* served(cookout, one);

    expect(one.attachment).toStrictEqual({
      contentType: OPAQUE,
      id,
      image: false,
      mediaType: type,
      name,
      size: bytes.length,
    });
    expect(answered).toStrictEqual({
      bytes,
      disposition: "inline",
      nosniff: "nosniff",
      policy: "sandbox; default-src 'none'",
      type,
    });
  }).pipe(Effect.provide(testCookout())),
);

it.effect.each([
  ["a QuickTime file named clip.mp4", "clip.mp4", "\u0000\u0000\u0000\u0014ftypqt  \u0000\u0000\u0002\u0000"],
  ["a HEIC photo", "photo.heic", "\u0000\u0000\u0000\u0018ftypheic\u0000\u0000\u0000\u0000mif1heic"],
  ["a Matroska file", "film.mkv", `${EBML}\u0088matroska`],
  ["an Ogg Theora video", "film.ogv", `${OGG_PAGE}\u0080theora`],
  ["an AVI", "film.avi", "RIFF\u0024\u0000\u0000\u0000AVI LIST"],
  ["a PDF", "paper.pdf", "%PDF-1.7\n"],
  ["text that starts with ID3", "notes.txt", "ID3 tags are read first."],
  ["a frame of a reserved bitrate", "data.bin", "\u00FF\u00FB\u00F0\u0064"],
  ["a frame of a free bitrate", "data.bin", "\u00FF\u00FB\u0000\u0064"],
  ["UTF-16 text", "notes.txt", "\u00FF\u00FEa\u0000b\u0000"],
  ["a file of one byte", "data.bin", "\u00FF"],
] as const)("%s is neither video nor audio: it downloads as application/octet-stream", ([, name, content]) =>
  Effect.gen(function* notMedia() {
    const cookout = yield* TestCookout;
    const bytes = bytesOf(content);
    const one = yield* posted(cookout, name, bytes);
    const { id } = one.attachment;
    const { disposition, type } = yield* served(cookout, one);

    expect(one.attachment).toStrictEqual({ contentType: OPAQUE, id, image: false, name, size: bytes.length });
    expect([disposition, type]).toStrictEqual(["attachment", OPAQUE]);
  }).pipe(Effect.provide(testCookout())),
);
