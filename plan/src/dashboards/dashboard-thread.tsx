import { Array as Arr, pipe } from "effect";
import type { BoardStore, ThreadMessagesState } from "../../../app/modules/board/index.ts";
import type { ChannelName, MessageId } from "../../../app/modules/sdk/index.ts";
import { useMemo, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { Report } from "./report.tsx";
import { latestDashboard } from "./latest.ts";
import { threadOf } from "../../../app/modules/board/index.ts";
import { words } from "./labels.ts";

interface Props {
  readonly channel: ChannelName;
  readonly store: BoardStore;
  readonly id: MessageId;
  readonly detail: boolean;
}
function useThread({ store, channel, id }: Props): ThreadMessagesState {
  const place = useMemo(() => ({ channel, id }), [channel, id]);
  const select = useMemo(() => threadOf(place), [place]);
  const subscribe = useMemo(() => store.threads.subscribeShowing(place), [place, store]);
  return useSyncExternalStore(subscribe, () => select(store.snapshot()));
}
function missing(detail: boolean): ReactNode {
  return detail && words.missing;
}
function report(props: Props, state: Extract<ThreadMessagesState, { readonly status: "loaded" }>): ReactNode {
  const { channel, id, detail } = props;
  if (state.parent.channel !== channel || state.parent.id !== id || state.deleted.has(id)) {
    return words.missing;
  }
  const current = latestDashboard({
    parent: state.parent,
    replies: pipe(
      state.replies,
      Arr.filter((reply) => !state.deleted.has(reply.id)),
    ),
  });
  if (current === null) {
    return missing(detail);
  }
  return <Report place={props} detail={detail} starter={state.parent.author.name} current={current} />;
}
export function DashboardThread(props: Props): ReactNode {
  const state = useThread(props);
  if (state.status === "loading") {
    return <p>{words.loading}</p>;
  }
  if (state.status === "failed") {
    return <p>{state.message}</p>;
  }
  return report(props, state);
}
