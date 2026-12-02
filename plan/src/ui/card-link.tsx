import type { Card } from "../cards.ts";
import type { ReactNode } from "react";

interface CardLinkProps {
  readonly card: Card;
  readonly open: boolean;
}

function lookOf(open: boolean): string {
  if (open) {
    return "border-foreground/30 bg-accent";
  }
  return "bg-card hover:bg-hover";
}

function currentOf(open: boolean): "page" | false {
  if (open) {
    return "page";
  }
  return false;
}

export function CardLink(props: CardLinkProps): ReactNode {
  const { card } = props;
  return (
    <li>
      <a
        aria-current={currentOf(props.open)}
        className={`flex flex-col gap-1 rounded-md border px-3 py-2 text-[13.5px] ${lookOf(props.open)}`}
        href={card.href}
      >
        <span className="line-clamp-3">{card.title}</span>
        <span className="truncate text-xs text-muted-foreground">{card.meta}</span>
      </a>
    </li>
  );
}
