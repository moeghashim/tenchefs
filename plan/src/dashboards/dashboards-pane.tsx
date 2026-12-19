import { Array as Arr, Option, pipe } from "effect";
import { CHANNEL, words } from "./labels.ts";
import type { Channel, MessageId } from "../../../app/modules/sdk/index.ts";
import { Pane, PaneHeader } from "../../../app/modules/design-system/layout.tsx";
import type { BoardStore } from "../../../app/modules/board/index.ts";
import { DashboardList } from "./dashboard-list.tsx";
import { DashboardThread } from "./dashboard-thread.tsx";
import { Empty } from "./empty.tsx";
import { PlanTabs } from "../ui/plan-tabs.tsx";
import type { ReactNode } from "react";

import { channelList } from "../../../app/modules/board/index.ts";
import { useSyncExternalStore } from "react";

interface Props {
  readonly store: BoardStore;
  readonly id: MessageId | undefined;
}
function content({ store, id }: Props, channel: Channel | null): ReactNode {
  if (channel === null) {
    return <Empty />;
  }
  if (typeof id !== "number") {
    return <DashboardList channel={channel.name} store={store} />;
  }
  return <DashboardThread channel={channel.name} store={store} id={id} detail />;
}
function useContent({ store, id }: Props): ReactNode {
  const state = useSyncExternalStore(store.subscribeShowing("channels"), () => channelList(store.snapshot()));
  if (state.status === "loading") {
    return null;
  }
  if (state.status === "failed") {
    return state.message;
  }
  return content(
    { id, store },
    pipe(
      state.channels,
      Arr.findFirst((entry) => entry.name === CHANNEL),
      Option.getOrNull,
    ),
  );
}
export function DashboardsPane(props: Props): ReactNode {
  const body = useContent(props);
  return (
    <Pane>
      <PaneHeader title={words.dashboards} description={null} sans>
        <PlanTabs tab="dashboards" />
      </PaneHeader>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 text-sm wrap-anywhere">{body}</div>
    </Pane>
  );
}
