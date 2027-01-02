import { Alert, Skeleton } from "../../design-system/content.tsx";
import type { MessageMenu, Selection } from "../../unread/index.ts";
import type { ThreadClosing, ThreadMessagesState } from "../../board/index.ts";
import { CardBody } from "../../design-system/layout.tsx";
import { ConversationReplies } from "./conversation-replies.tsx";
import type { MessageId } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import type { Reply } from "./use-message-menu.ts";
import { StandaloneEntry } from "./standalone-entry.tsx";
import { textOf } from "../../text/index.ts";

const NONE = 0;

interface ConversationBodyProps {
  readonly state: ThreadMessagesState;
  readonly linked: MessageId | null;
  readonly me: string;
  readonly readPosition: number | null;
  readonly menu: MessageMenu;
  readonly closing: ThreadClosing;
  readonly selection: Selection;
  readonly reply: Reply;
}

export function ConversationBody(props: ConversationBodyProps): ReactNode {
  const { state } = props;
  if (state.status === "loading") {
    return (
      <CardBody>
        <Skeleton width="short" />
        <Skeleton width="long" />
      </CardBody>
    );
  }
  if (state.status === "failed") {
    return (
      <Alert>{textOf("conversationBody.couldntLoadTheThread", { code: state.code, message: state.message })}</Alert>
    );
  }
  return (
    <>
      <StandaloneEntry
        closing={props.closing}
        label={textOf("conversationBody.first")}
        me={props.me}
        menu={props.menu}
        message={state.parent}
        receipts={state.receipts}
        reply={props.reply}
      />
      <ConversationReplies
        closing={props.closing}
        deleted={state.deleted}
        kept={NONE}
        linked={props.linked}
        readPosition={props.readPosition}
        unlined="shown"
        label={textOf("conversationBody.unread")}
        me={props.me}
        menu={props.menu}
        newLine={null}
        opened
        parent={state.parent}
        receipts={state.receipts}
        replies={state.replies}
        reply={props.reply}
        selection={props.selection}
      />
    </>
  );
}
