import { CHANNEL_DELETE_TEXT } from "./channel-delete-words.ts";
import type { ChannelName } from "../../sdk/index.ts";
import { DeleteIconButton } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { useBoardStore } from "./use-board.ts";
import { useCallback } from "react";
import { useIsAdmin } from "./use-is-admin.ts";

interface ChannelDeleteButtonProps {
  readonly channel: ChannelName;
}

export function ChannelDeleteButton(props: ChannelDeleteButtonProps): ReactNode {
  const { channel } = props;
  const { calls } = useBoardStore();
  const admin = useIsAdmin();
  const handleClick = useCallback(() => {
    calls.askDeleteChannel(channel);
  }, [calls, channel]);
  return admin && <DeleteIconButton label={CHANNEL_DELETE_TEXT.ask} onClick={handleClick} />;
}
