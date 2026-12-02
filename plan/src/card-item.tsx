import type { Card } from "./cards.ts";
import type { ReactNode } from "react";

interface CardItemProps {
  readonly card: Card;
}

export function CardItem(props: CardItemProps): ReactNode {
  const { card } = props;
  return (
    <a
      className="flex flex-col gap-1 rounded-lg border border-border bg-background p-3 hover:border-foreground/40"
      href={card.href}
    >
      <span className="font-medium">{card.title}</span>
      <span className="font-mono text-xs text-muted-foreground">{card.meta}</span>
    </a>
  );
}
