import { Array as Arr, pipe } from "effect";
import type { BoardView } from "../board-reads.ts";
import { MessageRow } from "./message-row.tsx";
import type { ReactNode } from "react";

interface MessageListProps {
  readonly channel: string;
  readonly view: BoardView;
}

const TEXT = { agent: "agent", empty: "No messages yet. Write the first one below.", person: "person" } as const;

function kindOf(view: BoardView, name: string): string {
  const human = pipe(
    view.people,
    Arr.some((person) => person.name === name && person.kind === "human"),
  );
  if (human) {
    return TEXT.person;
  }
  return TEXT.agent;
}

export function MessageList(props: MessageListProps): ReactNode {
  const { view } = props;
  const messages = view.messages[props.channel] ?? [];
  if (Arr.isReadonlyArrayEmpty(messages)) {
    return <p className="text-muted-foreground">{TEXT.empty}</p>;
  }
  return (
    <div className="flex flex-col gap-6">
      {pipe(
        messages,
        Arr.map((message) => (
          <MessageRow key={message.id} kind={kindOf(view, message.author.name)} message={message} />
        )),
      )}
    </div>
  );
}
