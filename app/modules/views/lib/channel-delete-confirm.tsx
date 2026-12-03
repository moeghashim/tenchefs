import { ChannelDeleteAsked } from "./channel-delete-asked.tsx";
import type { ReactNode } from "react";
import { channelDeleting } from "../../board/index.ts";
import { useBoardStore } from "./use-board.ts";
import { useSyncExternalStore } from "react";

export function ChannelDeleteConfirm(): ReactNode {
  const store = useBoardStore();
  const deleting = useSyncExternalStore(store.subscribe, () => channelDeleting(store.snapshot()));
  const { asked } = deleting;
  return asked !== null && <ChannelDeleteAsked asked={asked} deleting={deleting} />;
}
