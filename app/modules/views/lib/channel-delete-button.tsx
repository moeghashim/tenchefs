import type { ChannelName } from "../../sdk/index.ts";
import { DeleteIconButton } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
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
  return admin && <DeleteIconButton label={textOf("channelDelete.ask")} onClick={handleClick} />;
}
