import { bodyOf, refusalWords, titleOf } from "./channel-delete-words.ts";
import { useBoardStore, useChannelPage } from "./use-board.ts";
import type { ChannelDeleting } from "../../board/index.ts";
import type { ChannelName } from "../../sdk/index.ts";
import { ConfirmDialog } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useCallback } from "react";

interface ChannelDeleteAskedProps {
  readonly asked: ChannelName;
  readonly deleting: ChannelDeleting;
}

export function ChannelDeleteAsked(props: ChannelDeleteAskedProps): ReactNode {
  const { asked, deleting } = props;
  const { calls } = useBoardStore();
  const page = useChannelPage(asked);
  const handleCancel = calls.cancelDeleteChannel;
  const handleConfirm = useCallback(() => {
    calls.deleteChannel(asked);
  }, [asked, calls]);
  return (
    page.status === "loaded" && (
      <ConfirmDialog
        body={bodyOf({ channel: asked, page })}
        confirm={textOf("channelDelete.confirm")}
        destructive
        error={refusalWords(deleting)}
        onCancel={handleCancel}
        onConfirm={handleConfirm}
        open
        pending={deleting.pending}
        returnTo={null}
        title={titleOf(asked)}
      />
    )
  );
}
