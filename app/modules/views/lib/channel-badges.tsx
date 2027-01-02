import { NONE } from "./unread-counts.ts";
import { Pill } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { UnreadCounts } from "../../unread/index.ts";
import { textOf } from "../../text/index.ts";

interface ChannelBadgesProps {
  readonly counts: UnreadCounts;
}

export function ChannelBadges(props: ChannelBadgesProps): ReactNode {
  const { activity, forYou } = props.counts;
  return (
    <>
      {activity > NONE && (
        <Pill count={activity} label={textOf("channelBadges.unread", { count: activity })} tone="unseen" />
      )}
      {forYou > NONE && <Pill count={forYou} label={textOf("channelBadges.forYou", { count: forYou })} tone="loud" />}
    </>
  );
}
