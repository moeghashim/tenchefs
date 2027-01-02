import type { ComponentProps, ReactNode } from "react";
import { labelled, textOf } from "../../text/index.ts";
import type { Composer } from "./thread-draft.ts";
import type { PanelEdgeParts } from "../../design-system/layout.tsx";
import { SidePanel } from "../../design-system/layout.tsx";
import { ThreadContent } from "./thread-content.tsx";
import { ThreadGone } from "./thread-gone.tsx";
import type { ThreadHeadingOf } from "./use-thread-heading.ts";
import type { ThreadReading } from "./use-thread-reader.ts";
import { threadDraft } from "./thread-draft.ts";
import { useShownThread } from "./use-board.ts";
import { useThreadHeader } from "./use-thread-header.ts";
import { useThreadHeading } from "./use-thread-heading.ts";
import { useThreadPanelReading } from "./use-thread-reader.ts";

interface ThreadProps {
  readonly alone: boolean;
  readonly channel: ThreadHeadingOf["channel"];
  readonly composer: Composer;
  readonly edge: PanelEdgeParts;
  readonly keymap: ThreadHeadingOf["keymap"];
  readonly thread: ComponentProps<typeof ThreadContent>["thread"];
  readonly linked: ComponentProps<typeof ThreadContent>["linked"];
  readonly reading: ThreadReading["reading"];
  readonly unread: ThreadReading["unread"];
  readonly me: string;
  readonly scheduling: ComponentProps<typeof ThreadContent>["scheduling"];
}

export function ThreadView(props: ThreadProps): ReactNode {
  const { channel, thread } = props;
  const { closing, read: messages, state } = useShownThread({ place: { channel, id: thread } });
  const readPosition = useThreadPanelReading({
    me: props.me,
    reading: props.reading,
    selected: { channel, thread },
    unread: props.unread,
  });
  const header = useThreadHeader({ alone: props.alone, channel, closing, menu: props.unread.menu, state, thread });
  const heading = useThreadHeading({ channel, gone: header.gone, keymap: props.keymap, state });
  const handleClose = header.onClose;
  const draft = threadDraft({ channel, composer: props.composer, me: props.me, messages, thread });
  const handleFiles = draft.attachments.attach;
  return (
    <SidePanel
      alone={header.alone}
      closeHref={header.closeHref}
      closeLabel={textOf("thread.close")}
      detail={heading.detail}
      edge={props.edge}
      label={textOf("regions.thread")}
      menu={header.menu}
      onClose={handleClose}
      onFiles={handleFiles}
      title={heading.title}
      titling={heading.titling}
    >
      {header.gone && <ThreadGone landing={`aside${labelled("regions.thread")} a${labelled("thread.close")}`} />}
      {!header.gone && (
        <ThreadContent
          channel={channel}
          closing={closing}
          draft={draft}
          keymap={props.keymap}
          linked={props.linked}
          me={props.me}
          readPosition={readPosition}
          scheduling={props.scheduling}
          state={state}
          thread={thread}
          unread={props.unread}
        />
      )}
    </SidePanel>
  );
}
