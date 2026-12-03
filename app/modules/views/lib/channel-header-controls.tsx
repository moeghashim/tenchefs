import { ChannelDeleteButton } from "./channel-delete-button.tsx";
import { ChannelDeleteConfirm } from "./channel-delete-confirm.tsx";
import type { ChannelName } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { ScheduleCountLink } from "./schedule-count-link.tsx";
import { SubscriptionToggle } from "./subscription-toggle.tsx";
import type { SubscriptionsState } from "../../board/index.ts";

interface ChannelHeaderControlsProps {
  readonly channel: ChannelName;
  readonly subscribed: SubscriptionsState;
}

export function ChannelHeaderControls(props: ChannelHeaderControlsProps): ReactNode {
  const { subscribed } = props;
  return (
    <>
      {subscribed.status === "loaded" && <SubscriptionToggle channel={props.channel} state={subscribed} />}
      <ScheduleCountLink channel={props.channel} />
      <ChannelDeleteButton channel={props.channel} />
      <ChannelDeleteConfirm />
    </>
  );
}
