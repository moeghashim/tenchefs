import type { ComponentProps, ReactNode } from "react";
import { Pane, PaneHeader } from "../../design-system/layout.tsx";
import { useBoardStore, useChannelPage, useChannels, useSubscriptions } from "./use-board.ts";
import { ChannelFeed } from "./channel-feed.tsx";
import type { ChannelFeedProps } from "./channel-feed.tsx";
import { ChannelHeaderControls } from "./channel-header-controls.tsx";
import type { Composer } from "../../composer/index.ts";
import { MessageFooter } from "./message-footer.tsx";
import { NotBuiltView } from "./not-built.tsx";
import { SubscriptionRefusal } from "./subscription-refusal.tsx";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface ChannelProps {
  readonly scheduling: ComponentProps<typeof MessageFooter>["scheduling"];
  readonly channel: ChannelFeedProps["channel"];
  readonly composer: Composer;
  readonly keymap: ComponentProps<typeof MessageFooter>["keymap"];
  readonly newLine: {
    readonly subscribe: (listener: () => void) => () => void;
    readonly snapshot: () => number | null;
  };
  readonly me: string;
  readonly open: ChannelFeedProps["open"];
  readonly reading: ChannelFeedProps["reading"];
  readonly unread: ChannelFeedProps["unread"];
}

function useDescription(name: ChannelFeedProps["channel"]): string | null {
  const channels = useChannels();
  if (channels.status !== "loaded") {
    return null;
  }
  for (const channel of channels.channels) {
    if (channel.name === name && "description" in channel) {
      return channel.description;
    }
  }
  return null;
}

export function ChannelView(props: ChannelProps): ReactNode {
  const store = useBoardStore();
  const state = useChannelPage(props.channel);
  const description = useDescription(props.channel);
  const subscribed = useSubscriptions();
  const readPosition = useSyncExternalStore(props.newLine.subscribe, props.newLine.snapshot);
  const draft = props.composer.channelDraft(props.channel);
  const handleFiles = draft.attachments.attach;
  if (state.status === "failed" && state.code === "channel_not_found") {
    return <NotBuiltView description={textOf("channel.missing")} title={textOf("channel.nothing")} />;
  }
  return (
    <Pane onFiles={handleFiles}>
      <PaneHeader description={description} title={`#${props.channel}`}>
        <ChannelHeaderControls channel={props.channel} subscribed={subscribed} />
      </PaneHeader>
      <SubscriptionRefusal channel={props.channel} state={subscribed} />
      <ChannelFeed
        closing={store.calls}
        channel={props.channel}
        composer={props.composer}
        me={props.me}
        open={props.open}
        state={state}
        readPosition={readPosition}
        reading={props.reading}
        unread={props.unread}
      />
      <MessageFooter
        channel={props.channel}
        draft={draft}
        keymap={props.keymap}
        scheduling={props.scheduling}
        state={state}
      />
    </Pane>
  );
}
