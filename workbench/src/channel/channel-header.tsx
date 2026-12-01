import type { ReactNode } from "react";

interface ChannelHeaderProps {
  readonly channel: string;
  readonly helper: string;
}

const TEXT = {
  builds: (helper: string): string => `You, your team and the builder agents. This channel builds ${helper}.`,
  plain: "You, your team and the builder agents.",
} as const;

function lineOf(helper: string): string {
  if (helper === "") {
    return TEXT.plain;
  }
  return TEXT.builds(helper);
}

export function ChannelHeader(props: ChannelHeaderProps): ReactNode {
  return (
    <header className="flex min-h-20 items-center gap-4 border-b border-border px-8">
      <h1 className="text-xl font-semibold">{`# ${props.channel}`}</h1>
      <p className="truncate text-muted-foreground">{lineOf(props.helper)}</p>
    </header>
  );
}
