import type { ChannelName, MessageId } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { ThreadChip } from "../../design-system/messages.tsx";
import { firstLineOf } from "./first-line.ts";
import { hrefOf } from "../../paths/index.ts";
import { useLinkedThread } from "./use-linked-thread.ts";

interface ShownShortlinkProps {
  readonly channel: ChannelName;
  readonly thread: MessageId;
}

export function ShownShortlink({ channel, thread }: ShownShortlinkProps): ReactNode {
  const shortlink = `#${channel}/${String(thread)}`;
  const linked = useLinkedThread({ channel, id: thread });
  if (linked === null) {
    return shortlink;
  }
  const { closedAt, text, title = firstLineOf(text) } = linked;
  return (
    <ThreadChip
      closed={typeof closedAt === "string"}
      href={hrefOf({ channel, name: "thread", thread })}
      shortlink={shortlink}
    >
      {title || shortlink}
    </ThreadChip>
  );
}
