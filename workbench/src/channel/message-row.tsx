import { AvatarLetter } from "./avatar-letter.tsx";
import { MentionText } from "./mention-text.tsx";
import type { Message } from "../../../app/modules/sdk/index.ts";
import { MessageMeta } from "./message-meta.tsx";
import type { ReactNode } from "react";

interface MessageRowProps {
  readonly message: Message;
  readonly kind: string;
}

export function MessageRow(props: MessageRowProps): ReactNode {
  const { message } = props;
  return (
    <article className="flex gap-4">
      <AvatarLetter name={message.author.name} />
      <div className="flex min-w-0 flex-col gap-1">
        <MessageMeta at={message.createdAt} kind={props.kind} name={message.author.name} />
        <MentionText text={message.text} />
      </div>
    </article>
  );
}
