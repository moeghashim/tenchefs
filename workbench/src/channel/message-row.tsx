import { AvatarLetter } from "./avatar-letter.tsx";
import { MessageMeta } from "./message-meta.tsx";
import type { ReactNode } from "react";
import type { TopLevelMessage } from "../../../app/modules/sdk/index.ts";

interface MessageRowProps {
  readonly message: TopLevelMessage;
  readonly kind: string;
}

export function MessageRow(props: MessageRowProps): ReactNode {
  const { message } = props;
  return (
    <article className="flex gap-4">
      <AvatarLetter name={message.author.name} />
      <div className="flex min-w-0 flex-col gap-1">
        <MessageMeta at={message.createdAt} kind={props.kind} name={message.author.name} />
        <p className="break-words whitespace-pre-wrap">{message.text}</p>
      </div>
    </article>
  );
}
