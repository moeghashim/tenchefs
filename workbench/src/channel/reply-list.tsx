import { Array as Arr, pipe } from "effect";
import { MessageRow } from "./message-row.tsx";
import type { Person } from "../board-reads.ts";
import type { ReactNode } from "react";
import type { Reply } from "../../../app/modules/sdk/index.ts";
import { kindOf } from "./kind-of.ts";

interface ReplyListProps {
  readonly replies: readonly Reply[];
  readonly people: readonly Person[];
}

export function ReplyList(props: ReplyListProps): ReactNode {
  if (Arr.isReadonlyArrayEmpty(props.replies)) {
    return null;
  }
  return (
    <div className="ml-12 flex flex-col gap-4 border-l-2 border-border pl-4">
      {pipe(
        props.replies,
        Arr.map((reply) => (
          <MessageRow key={reply.id} kind={kindOf({ name: reply.author.name, people: props.people })} message={reply} />
        )),
      )}
    </div>
  );
}
