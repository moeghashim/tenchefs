import { Array as Arr, pipe } from "effect";
import type { BoardView } from "../board-reads.ts";
import { MessageThread } from "./message-thread.tsx";
import type { ReactNode } from "react";

interface MessageListProps {
  readonly channel: string;
  readonly view: BoardView;
}

const TEXT = { empty: "No messages yet. Write the first one below." } as const;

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
        Arr.map((message) => <MessageThread key={message.id} message={message} view={view} />),
      )}
    </div>
  );
}
