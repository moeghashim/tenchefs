import type { ByteRange } from "../../../storage/server.ts";
import { Option } from "effect";

const FROM_END = /^bytes=[ \t]*-(?<length>\d+)[ \t]*$/iu;
const FROM_START = /^bytes=[ \t]*(?<first>\d+)-(?<last>\d*)[ \t]*$/iu;
const START = 0;
const ONE = 1;

type AskedRange = ByteRange | "whole" | "unsatisfiable";

interface Asking {
  readonly header: string;
  readonly size: number;
}

function matched(rule: Readonly<RegExp>, header: string): Option.Option<readonly string[]> {
  return Option.fromNullishOr(rule.exec(header));
}

function lastOf(last: string, size: number): number {
  if (last === "") {
    return size - ONE;
  }
  return Math.min(Number(last), size - ONE);
}

function fromEnd(length: number, size: number): AskedRange {
  if (length === START) {
    return "unsatisfiable";
  }
  return { first: Math.max(START, size - length), last: size - ONE };
}

function fromStart(first: number, last: string, size: number): AskedRange {
  if (last !== "" && Number(last) < first) {
    return "whole";
  }
  if (first >= size) {
    return "unsatisfiable";
  }
  return { first, last: lastOf(last, size) };
}

function askedRange({ header, size }: Asking): AskedRange {
  const tail = Option.map(matched(FROM_END, header), ([, length = ""]: readonly string[]) =>
    fromEnd(Number(length), size),
  );
  const span = Option.map(matched(FROM_START, header), ([, first = "", last = ""]: readonly string[]) =>
    fromStart(Number(first), last, size),
  );
  return Option.getOrElse(
    Option.orElse(tail, () => span),
    (): AskedRange => "whole",
  );
}

function byteLength({ first, last }: ByteRange): number {
  return last - first + ONE;
}

export { askedRange, byteLength };
