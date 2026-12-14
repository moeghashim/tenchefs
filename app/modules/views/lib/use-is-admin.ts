import { identityList, loggedInName } from "../../board/index.ts";
import { useBoardStore } from "./use-board.ts";
import { useSyncExternalStore } from "react";

function useIsAdmin(): boolean {
  const store = useBoardStore();
  return useSyncExternalStore(store.subscribeShowing("identities"), () => {
    const state = store.snapshot();
    const me = loggedInName(state);
    return identityList(state).some((identity) => identity.name === me && identity.admin);
  });
}

export { useIsAdmin };
