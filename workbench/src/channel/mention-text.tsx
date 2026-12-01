import { Array as Arr, String as Str, pipe } from "effect";
import type { ReactNode } from "react";

interface MentionTextProps {
  readonly text: string;
}

const MENTION = /(?<mention>@[\w-]+(?:\/[\w-]+)?)/u;

const EVERY_OTHER = 2;

const PLAIN = 0;

function partOf(part: string, index: number): ReactNode {
  if (index % EVERY_OTHER === PLAIN) {
    return part;
  }
  return (
    <span className="rounded bg-mention-bg px-1 font-medium text-mention-bar" key={`${String(index)}${part}`}>
      {part}
    </span>
  );
}

export function MentionText(props: MentionTextProps): ReactNode {
  return <p className="break-words whitespace-pre-wrap">{pipe(Str.split(props.text, MENTION), Arr.map(partOf))}</p>;
}
