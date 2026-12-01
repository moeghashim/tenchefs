import type { ReactNode } from "react";

interface FlowNoteProps {
  readonly text: string;
}

const ARROW = "↕";

export function FlowNote(props: FlowNoteProps): ReactNode {
  return (
    <p className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
      <span aria-hidden="true" className="text-xl">
        {ARROW}
      </span>
      {props.text}
    </p>
  );
}
