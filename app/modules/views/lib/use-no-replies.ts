import { useMemo, useSyncExternalStore } from "react";
import type { Identity } from "../../sdk/index.ts";
import { identityList } from "../../board/index.ts";
import { isNoReply } from "../../identities/no-replies.ts";
import { useBoardStore } from "./use-board.ts";

const BETWEEN = " ";

function joinedNoReplies(listed: readonly Identity[]): string {
  return listed
    .filter((identity) => isNoReply(identity))
    .map((identity) => identity.name)
    .join(BETWEEN);
}

function namesIn(joined: string): readonly string[] {
  if (joined === "") {
    return [];
  }
  return joined.split(BETWEEN);
}

export function useNoReplyNames(): readonly string[] {
  const store = useBoardStore();
  const joined = useSyncExternalStore(store.subscribeShowing("identities"), () =>
    joinedNoReplies(identityList(store.snapshot())),
  );
  return useMemo(() => namesIn(joined), [joined]);
}
