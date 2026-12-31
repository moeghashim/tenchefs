import type { ErrorResponse, Refusal } from "../../../http/index.ts";
import { Predicate, String as Str, pipe } from "effect";
import type { Attachment } from "../../index.ts";
import type { ByteRange } from "../../../storage/server.ts";
import { byteLength } from "./byte-range.ts";

const OK = 200;
const PARTIAL_CONTENT = 206;
const RANGE_NOT_SATISFIABLE = 416;

const serving = {
  "cache-control": "private, max-age=31536000, immutable",
  "content-security-policy": "sandbox; default-src 'none'",
  "x-content-type-options": "nosniff",
};

function rangeNotSatisfiable(size: number): Refusal {
  return {
    code: "range_not_satisfiable",
    message: `The attachment has no bytes in that range: it holds ${String(size)}.`,
    status: RANGE_NOT_SATISFIABLE,
  };
}

const PLAIN_NAME = /[^\w .-]/gu;
const FALLBACK_NAME = "attachment";
const ONLY_DOTS = /^\.*$/u;

function plainName(name: string): string {
  const plain = Str.trim(Str.replaceAll(PLAIN_NAME, "_")(name));
  if (ONLY_DOTS.test(plain)) {
    return FALLBACK_NAME;
  }
  return plain;
}

function encodedName(name: string): string {
  return pipe(
    encodeURIComponent(name),
    Str.replaceAll("'", "%27"),
    Str.replaceAll("(", "%28"),
    Str.replaceAll(")", "%29"),
    Str.replaceAll("*", "%2A"),
  );
}

function contentDisposition({ image, mediaType, name }: Attachment): string {
  const named = `filename="${plainName(name)}"; filename*=UTF-8''${encodedName(name)}`;
  if (image || Predicate.isNotUndefined(mediaType)) {
    return `inline; ${named}`;
  }
  return `attachment; ${named}`;
}

interface Serving {
  readonly attachment: Attachment;
  readonly range: ByteRange | "whole";
}

interface ServedAs {
  readonly contentLength: number;
  readonly contentType: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly status: number;
}

interface Unsatisfiable {
  readonly body: ErrorResponse;
  readonly headers: Readonly<Record<string, string>>;
  readonly status: number;
}

function servedAs({ attachment, range }: Serving): ServedAs {
  const { size } = attachment;
  const whole = {
    contentLength: size,
    contentType: attachment.mediaType ?? attachment.contentType,
    headers: { ...serving, "accept-ranges": "bytes", "content-disposition": contentDisposition(attachment) },
    status: OK,
  };
  if (range === "whole") {
    return whole;
  }
  const part = `bytes ${String(range.first)}-${String(range.last)}/${String(size)}`;
  return {
    ...whole,
    contentLength: byteLength(range),
    headers: { ...whole.headers, "content-range": part },
    status: PARTIAL_CONTENT,
  };
}

function unsatisfiable(size: number): Unsatisfiable {
  const { status, ...error } = rangeNotSatisfiable(size);
  const headers = { ...serving, "accept-ranges": "bytes", "content-range": `bytes */${String(size)}` };
  return { body: { error }, headers, status };
}

export { servedAs, serving, unsatisfiable };
export { askedRange } from "./byte-range.ts";
