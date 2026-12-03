import { identityList, loggedInName } from "../../board/index.ts";
import { useCallback, useSyncExternalStore } from "react";
import { CHANNEL_DELETE_TEXT } from "./channel-delete-words.ts";
import type { ChannelName } from "../../sdk/index.ts";
import { DeleteIconButton } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { useBoardStore } from "./use-board.ts";

interface ChannelDeleteButtonProps {
  readonly channel: ChannelName;
}

function useIsAdmin(): boolean {
  const store = useBoardStore();
  return useSyncExternalStore(store.subscribeShowing("identities"), () => {
    const state = store.snapshot();
    const me = loggedInName(state);
    return identityList(state).some((identity) => identity.name === me && identity.admin);
  });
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
