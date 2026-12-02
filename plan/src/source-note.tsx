import type { ReactNode } from "react";
import type { Source } from "./plan-view.ts";

interface SourceNoteProps {
  readonly source: Source;
  readonly text: string;
  readonly link?: boolean;
}

const TEXT = { logIn: "Log in" } as const;

export function SourceNote(props: SourceNoteProps): ReactNode {
  if (props.source !== "failed") {
    return null;
  }
  return (
    <p className="flex gap-2 rounded-lg bg-mention-bg px-4 py-2 text-sm text-mention-bar">
      {props.text}
      {props.link === true && (
        <a className="underline" href="/">
          {TEXT.logIn}
        </a>
      )}
    </p>
  );
}
