import type { ReactNode } from "react";

interface AsideNoteProps {
  readonly text: string;
}

export function AsideNote(props: AsideNoteProps): ReactNode {
  return <p className="ml-auto text-muted-foreground">{props.text}</p>;
}
