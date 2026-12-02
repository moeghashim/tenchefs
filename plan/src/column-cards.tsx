import { Array as Arr, pipe } from "effect";
import type { Card } from "./cards.ts";
import { CardItem } from "./card-item.tsx";
import type { ReactNode } from "react";

interface ColumnCardsProps {
  readonly cards: readonly Card[];
  readonly empty: string;
}

export function ColumnCards(props: ColumnCardsProps): ReactNode {
  if (Arr.isReadonlyArrayEmpty(props.cards)) {
    return <p className="px-1 text-sm text-muted-foreground">{props.empty}</p>;
  }
  return (
    <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
      {pipe(
        props.cards,
        Arr.map((card) => <CardItem card={card} key={card.key} />),
      )}
    </div>
  );
}
