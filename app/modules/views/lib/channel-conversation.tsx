import { actionsOf, openLinkOf } from "./conversation-parts.ts";
import { ChannelConversationPanel } from "./channel-conversation-panel.tsx";
import type { ChannelName } from "../../sdk/index.ts";
import { ConversationMissing } from "./conversation-missing.tsx";
import type { ConversationProps } from "./conversation-parts.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useChannelPosts } from "./use-channel-posts.ts";
import { useChannelReader } from "./use-channel-reader.ts";

const LAST = -1;

interface ChannelConversationProps extends Omit<ConversationProps, "selected"> {
  readonly channel: ChannelName;
}

export function ChannelConversation(props: ChannelConversationProps): ReactNode {
  const { channel } = props;
  const posts = useChannelPosts({ channel, me: props.me, unread: props.unread });
  const reader = useChannelReader({ ...props, channel });
  if (posts === null) {
    return null;
  }
  const newest = posts.at(LAST) ?? null;
  if (newest === null) {
    return <ConversationMissing />;
  }
  return (
    <ChannelConversationPanel
      actions={actionsOf({ keymap: props.keymap, reader })}
      channel={channel}
      composer={props.composer}
      edge={props.edge}
      keymap={props.keymap}
      newest={newest}
      me={props.me}
      menu={props.unread.menu}
      open={openLinkOf({
        keymap: props.keymap,
        label: textOf("channelConversation.openIn", { channel }),
        to: { channel, name: "channel" },
      })}
      posts={posts}
      reader={reader}
      scheduling={props.scheduling}
      selection={props.unread.selection({ channel, thread: null })}
    />
  );
}
