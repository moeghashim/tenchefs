import type { Block } from "../sample-system.ts";
import type { ReactNode } from "react";
import { StateMark } from "../parts/state-mark.tsx";

interface BlockTileProps {
  readonly block: Block;
  readonly open: boolean;
}

function lookOf(open: boolean): string {
  if (open) {
    return "flex flex-col gap-2 rounded-lg border border-foreground bg-card p-5";
  }
  return "flex flex-col gap-2 rounded-lg border border-border bg-card p-5";
}

export function BlockTile(props: BlockTileProps): ReactNode {
  const { block } = props;
  return (
    <section className={lookOf(props.open)}>
      <h2 className="flex items-center gap-3 font-semibold">
        <StateMark state={block.state} />
        {block.name}
      </h2>
      <p className="text-muted-foreground">{block.text}</p>
      <p className="font-mono text-sm text-muted-foreground">{`${block.built} of ${block.total} steps built`}</p>
    </section>
  );
}
