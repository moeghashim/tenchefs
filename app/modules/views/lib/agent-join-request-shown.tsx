import type { AgentJoinApproval, AgentJoinApprovalState } from "../../board/index.ts";
import { Alert, Muted } from "../../design-system/content.tsx";
import { CheckField, InputField } from "../../design-system/controls.tsx";
import { AgentJoinRequestAnswers } from "./agent-join-request-answers.tsx";
import { ApprovalRequestDetailsView } from "./approval-request-details.tsx";
import { CardBody } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

type ShownState = Extract<AgentJoinApprovalState, { readonly idleExpiry: string }>;

interface AgentJoinRequestShownProps {
  readonly approval: AgentJoinApproval;
  readonly state: ShownState;
}

function becomes({ agentJoinRequest }: ShownState): string {
  if (agentJoinRequest.creates) {
    return textOf("agentJoinRequestShown.createsOwnedByYouAnd", { joins: agentJoinRequest.joins });
  }
  return textOf("agentJoinRequestShown.joinsAsWhichYouOwn", { joins: agentJoinRequest.joins });
}

function liveNote({ agentJoinRequest }: ShownState): string | null {
  const live = agentJoinRequest.liveSessionExpiresAt ?? null;
  if (live === null) {
    return null;
  }
  return textOf("agentJoinRequestShown.live", { joins: agentJoinRequest.joins, live });
}

function refusalText({ refusal }: ShownState): string | null {
  if (refusal === null) {
    return null;
  }
  return textOf("agentJoinRequestShown.couldntApprove", { code: refusal.code, message: refusal.message });
}

export function AgentJoinRequestShown(props: AgentJoinRequestShownProps): ReactNode {
  const { approval, state } = props;
  const { agentJoinRequest } = state;
  const note = liveNote(state);
  const refused = refusalText(state);
  const handleIdleExpiry = approval.editIdleExpiry;
  const handleReplace = approval.editReplace;
  return (
    <CardBody>
      <ApprovalRequestDetailsView details={agentJoinRequest} />
      <Muted>
        {textOf("agentJoinRequestShown.asksToJoinUntil", {
          as: agentJoinRequest.as,
          expiresAt: agentJoinRequest.expiresAt,
        })}
      </Muted>
      <Muted>{becomes(state)}</Muted>
      <InputField
        error={null}
        help={textOf("agentJoinRequestShown.atMostAsAskedYou", { idleExpiry: agentJoinRequest.idleExpiry })}
        kind="text"
        label={textOf("agentJoinRequestShown.idleExpiry")}
        onEdit={handleIdleExpiry}
        required
        value={state.idleExpiry}
      />
      {note !== null && (
        <CheckField
          checked={state.replace}
          error={null}
          help={note}
          label={textOf("agentJoinRequestShown.replace")}
          onEdit={handleReplace}
          required={false}
        />
      )}
      {refused !== null && <Alert>{refused}</Alert>}
      <AgentJoinRequestAnswers approval={approval} state={state} />
    </CardBody>
  );
}
