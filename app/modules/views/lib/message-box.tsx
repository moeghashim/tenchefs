import type { Outgoing, PostState } from "../../board/index.ts";
import { Alert } from "../../design-system/content.tsx";
import { AttachRefusal } from "./attach-refusal.tsx";
import { BoxFrame } from "../../design-system/layout.tsx";
import type { Draft } from "../../composer/index.ts";
import { MessageForm } from "./message-form.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

const FAILED = { message: "messageBox.failedMessage", reply: "messageBox.failedReply" } as const;

interface MessageBoxText {
  readonly field: string;
  readonly form: string;
  readonly posts: "message" | "reply";
}

interface MessageBoxProps {
  readonly draft: Draft;
  readonly post: PostState;
  readonly onPost: (outgoing: Outgoing, posted: () => void) => void;
  readonly text: MessageBoxText;
  readonly focused: boolean;
}

export function MessageBox(props: MessageBoxProps): ReactNode {
  const { draft, post, text } = props;
  return (
    <BoxFrame>
      <MessageForm
        draft={draft}
        focused={props.focused}
        onPost={props.onPost}
        posting={post.status === "posting"}
        text={text}
      />
      <AttachRefusal attachments={draft.attachments} />
      {post.status === "failed" && (
        <Alert>{textOf(FAILED[text.posts], { code: post.code, message: post.message })}</Alert>
      )}
    </BoxFrame>
  );
}
