import { useCallback, useMemo, useSyncExternalStore } from "react";
import { Array as Arr } from "effect";
import type { BoardStore } from "../../../app/modules/board/index.ts";
import type { ChannelName } from "../../../app/modules/sdk/index.ts";
import { DashboardThread } from "./dashboard-thread.tsx";
import { Empty } from "./empty.tsx";
import type { ReactNode } from "react";
import { channelPage } from "../../../app/modules/board/index.ts";
import { words } from "./labels.ts";

interface Props {
  readonly store: BoardStore;
  readonly channel: ChannelName;
}
export function DashboardList({ store, channel }: Props): ReactNode {
  const select = useMemo(() => channelPage(channel), [channel]);
  const subscribe = useMemo(() => store.channelPages.subscribeShowing(channel), [channel, store]);
  const page = useSyncExternalStore(subscribe, () => select(store.snapshot()));
  const handleOlder = useCallback(() => {
    store.channelPages.loadOlder(channel);
  }, [channel, store]);
  if (page.status === "loading") {
    return words.loading;
  }
  if (page.status === "failed") {
    return page.message;
  }
  return (
    <>
      <div className="flex flex-col gap-3">
        {Arr.map(
          Arr.reverse(page.messages),
          ({ id }) =>
            !page.deleted.has(id) && (
              <DashboardThread key={id} channel={channel} store={store} id={id} detail={false} />
            ),
        )}
        <Empty />
      </div>
      {page.hasMore && (
        <button
          className="mt-3 text-link"
          disabled={page.older.status === "loading"}
          onClick={handleOlder}
          type="button"
        >
          {words.older}
        </button>
      )}
      {page.older.status === "failed" && <p>{page.older.message}</p>}
    </>
  );
}
