import type { Reply, TopLevelMessage } from "../../../app/modules/sdk/index.ts";
import type { BoardView } from "../board-reads.ts";
import { MessageRow } from "./message-row.tsx";
import type { ReactNode } from "react";
import { ReplyList } from "./reply-list.tsx";
import { kindOf } from "./kind-of.ts";

interface MessageThreadProps {
  readonly message: TopLevelMessage;
  readonly view: BoardView;
}

const NONE: readonly Reply[] = [];

export function MessageThread(props: MessageThreadProps): ReactNode {
  const { message, view } = props;
  const replies = view.replies[String(message.id)] ?? NONE;
  return (
    <div className="flex flex-col gap-4">
      <MessageRow kind={kindOf({ name: message.author.name, people: view.people })} message={message} />
      <ReplyList people={view.people} replies={replies} />
    </div>
  );
}
