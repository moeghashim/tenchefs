import type { ReactNode } from "react";

interface TagProps {
  readonly text: string;
}

export function Tag(props: TagProps): ReactNode {
  return <span className="rounded-full border border-border px-2 py-0.5 font-mono text-xs">{props.text}</span>;
}
