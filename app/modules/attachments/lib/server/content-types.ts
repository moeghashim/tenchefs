import { Array as Arr, Option } from "effect";
import type { ImageContentType, MediaType } from "../../index.ts";

type Signature<Type> = readonly [Type, string];

const START = 0;
const HEAD_LENGTH = 80;

const IMAGES: readonly Signature<ImageContentType>[] = [
  ["image/png", String.raw`^\u0089PNG\r\n\u001A\n`],
  ["image/jpeg", String.raw`^\u00FF\u00D8\u00FF`],
  ["image/gif", "^GIF8[79]a"],
  ["image/webp", String.raw`^RIFF[\s\S]{4}WEBP`],
];

const MP4_BRANDS = "isom|iso[2-9a-c]|mp4[12]|mp71|avc1|dash|cmfc|MSNV|M4V[ HP]";
const OGG_AUDIO = String.raw`OpusHead|\u0001vorbis|\u007FFLAC|Speex {3}`;

const MEDIA: readonly Signature<MediaType>[] = [
  ["audio/mp4", String.raw`^[\s\S]{4}ftypM4[AB] `],
  ["video/mp4", String.raw`^[\s\S]{4}ftyp(?:${MP4_BRANDS})`],
  ["video/webm", String.raw`^\u001A\u0045\u00DF\u00A3[\s\S]*?\u0042\u0082(?:\u0084|\u0001\u0000{6}\u0004)webm`],
  ["audio/ogg", String.raw`^OggS[\s\S]{24}(?:${OGG_AUDIO})`],
  ["audio/wav", String.raw`^RIFF[\s\S]{4}WAVE`],
  ["audio/mpeg", String.raw`^ID3[\u0002-\u0004][\s\S]{2}[\u0000-\u007F]{4}`],
  ["audio/mpeg", String.raw`^\u00FF[\u00E2\u00E3\u00F2\u00F3\u00FA\u00FB][\u0010-\u00EF]`],
];

function firstMatch<Type>(signatures: readonly Signature<Type>[], bytes: Uint8Array): Option.Option<Type> {
  const head = String.fromCodePoint(...bytes.subarray(START, HEAD_LENGTH));
  return Arr.findFirst(signatures, ([, signature]) => new RegExp(signature, "u").test(head)).pipe(
    Option.map(([type]) => type),
  );
}

function imageTypeOf(bytes: Uint8Array): Option.Option<ImageContentType> {
  return firstMatch(IMAGES, bytes);
}

function mediaTypeOf(bytes: Uint8Array): Option.Option<MediaType> {
  return firstMatch(MEDIA, bytes);
}

export { imageTypeOf, mediaTypeOf };
