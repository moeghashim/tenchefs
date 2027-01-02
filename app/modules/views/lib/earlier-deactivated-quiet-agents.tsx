import type { DeactivatedQuietAgents, DeactivatedQuietAgentsState } from "../../unread/index.ts";
import type { DeactivatedQuietAgent } from "../../sdk/index.ts";
import { DeactivatedQuietAgentRow } from "./deactivated-quiet-agent-row.tsx";
import { FeedList } from "../../design-system/feed.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

const NONE = 0;

interface EarlierDeactivatedQuietAgentsProps {
  readonly entries: DeactivatedQuietAgents;
}

function readOf(state: DeactivatedQuietAgentsState): readonly DeactivatedQuietAgent[] {
  if (state.status !== "loaded") {
    return [];
  }
  return state.deactivatedQuietAgents.filter(({ read }) => read);
}

export function EarlierDeactivatedQuietAgents(props: EarlierDeactivatedQuietAgentsProps): ReactNode {
  const state = useSyncExternalStore(props.entries.subscribe, props.entries.snapshot);
  const read = readOf(state);
  return (
    read.length > NONE && (
      <FeedList label={textOf("earlierDeactivatedQuietAgents.label")}>
        {read.map((entry) => (
          <DeactivatedQuietAgentRow entry={entry} key={entry.id} />
        ))}
      </FeedList>
    )
  );
}
