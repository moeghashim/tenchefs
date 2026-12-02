import { Array as Arr, pipe } from "effect";
import type { Card } from "../cards.ts";
import { CardLink } from "./card-link.tsx";
import { Muted } from "../../../app/modules/design-system/content.tsx";
import type { ReactNode } from "react";

interface ColumnCardsProps {
  readonly cards: readonly Card[];
  readonly empty: string;
  readonly open: string;
}

export function ColumnCards(props: ColumnCardsProps): ReactNode {
  const { open } = props;
  if (Arr.isReadonlyArrayEmpty(props.cards)) {
    return <Muted>{props.empty}</Muted>;
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {pipe(
        props.cards,
        Arr.map((card) => <CardLink card={card} key={card.key} open={open === card.href} />),
      )}
    </ul>
  );
}
