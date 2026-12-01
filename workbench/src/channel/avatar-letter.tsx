import { Option, String as Str, pipe } from "effect";
import type { ReactNode } from "react";

interface AvatarLetterProps {
  readonly name: string;
}

const LOOKS: readonly string[] = [
  "bg-violet-600",
  "bg-sky-700",
  "bg-amber-800",
  "bg-emerald-700",
  "bg-rose-700",
  "bg-neutral-700",
];

const FIRST = 0;

const PLAIN = "bg-neutral-700";

function lookOf(name: string): string {
  const code = pipe(
    name,
    Str.codePointAt(FIRST),
    Option.getOrElse(() => FIRST),
  );
  return LOOKS[code % LOOKS.length] ?? PLAIN;
}

function letterOf(name: string): string {
  return pipe(
    name,
    Str.charAt(FIRST),
    Option.map(Str.toUpperCase),
    Option.getOrElse(() => "?"),
  );
}

export function AvatarLetter(props: AvatarLetterProps): ReactNode {
  return (
    <span
      aria-hidden="true"
      className={`grid size-10 shrink-0 place-items-center rounded-md font-semibold text-white ${lookOf(props.name)}`}
    >
      {letterOf(props.name)}
    </span>
  );
}
