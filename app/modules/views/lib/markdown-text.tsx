import type { Components, Options } from "react-markdown";
import { MESSAGE_COMPONENTS } from "./markdown-components.ts";
import Markdown from "react-markdown";
import type { Message } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { remarkMessageText } from "./markdown-tree.ts";
import { useChannelNames } from "./use-channel-names.ts";
import { useMemo } from "react";
import { useNoReplyNames } from "./use-no-replies.ts";

type Plugins = NonNullable<Options["remarkPlugins"]>;

const COMPONENTS: Components = MESSAGE_COMPONENTS;

interface MarkdownTextProps {
  readonly message: Pick<Message, "mentions" | "roleMentions" | "text">;
  readonly me: string;
}

export function MarkdownText(props: MarkdownTextProps): ReactNode {
  const { me, message } = props;
  const noReplies = useNoReplyNames();
  const channels = useChannelNames();
  const plugins = useMemo(
    (): Plugins => [
      remarkGfm,
      remarkBreaks,
      [remarkMessageText, { channels, me, mentions: message.mentions, noReplies, roleMentions: message.roleMentions }],
    ],
    [channels, noReplies, me, message.mentions, message.roleMentions],
  );
  return (
    <Markdown components={COMPONENTS} remarkPlugins={plugins}>
      {message.text}
    </Markdown>
  );
}
