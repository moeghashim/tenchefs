import { FeedNoticeRow, RowButton } from "../../design-system/feed.tsx";
import { useCallback, useSyncExternalStore } from "react";
import type { AgentJoinRequests } from "../../unread/index.ts";
import { Alert } from "../../design-system/content.tsx";
import { ButtonRow } from "../../design-system/controls.tsx";
import type { InboxAgentJoinRequest } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useAuthor } from "./use-author.ts";
import { useTimeAgo } from "./use-time-ago.ts";

interface AgentJoinRequestRowProps {
  readonly request: InboxAgentJoinRequest;
  readonly requests: AgentJoinRequests;
}

function refusalText(requests: ReturnType<AgentJoinRequests["snapshot"]>, userCode: string): string | null {
  const refused = requests.refused.get(userCode) ?? null;
  if (refused === null) {
    return null;
  }
  return textOf("agentJoinRequestRow.couldntApprove", { code: refused.code, message: refused.message });
}

function whyText(request: InboxAgentJoinRequest): string {
  const live = request.liveSessionExpiresAt ?? null;
  if (live === null) {
    return request.text;
  }
  return textOf("agentJoinRequestRow.live", { name: request.agent.name, request: request.text });
}

export function AgentJoinRequestRow(props: AgentJoinRequestRowProps): ReactNode {
  const { request, requests } = props;
  const state = useSyncExternalStore(requests.subscribe, requests.snapshot);
  const { agent, displayName, note, presence, profileHref } = useAuthor(request.agent);
  const time = useTimeAgo(request.createdAt);
  const handleApprove = useCallback(() => {
    requests.approve(request.userCode);
  }, [requests, request]);
  const handleReplace = useCallback(() => {
    requests.replace(request.userCode);
  }, [requests, request]);
  const handleDismiss = useCallback(() => {
    requests.dismiss(request.userCode);
  }, [requests, request]);
  const refused = refusalText(state, request.userCode);
  const live = Boolean(request.liveSessionExpiresAt);
  return (
    <FeedNoticeRow
      agent={agent}
      displayName={displayName}
      href={profileHref}
      level="for-you"
      name={request.agent.name}
      note={note}
      presence={presence}
      time={time}
      why={whyText(request)}
    >
      <ButtonRow>
        {!live && <RowButton onClick={handleApprove}>{textOf("agentJoinRequestRow.approve")}</RowButton>}
        {live && <RowButton onClick={handleReplace}>{textOf("agentJoinRequestRow.replace")}</RowButton>}
        <RowButton onClick={handleDismiss}>{textOf("agentJoinRequestRow.dismiss")}</RowButton>
      </ButtonRow>
      {refused !== null && <Alert>{refused}</Alert>}
    </FeedNoticeRow>
  );
}
