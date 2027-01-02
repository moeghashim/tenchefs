import type { ComponentProps, ReactNode } from "react";
import type { AskedRows } from "./asked-rows.ts";
import { ButtonRow } from "../../design-system/controls.tsx";
import { DeactivatedQuietAgentRow } from "./deactivated-quiet-agent-row.tsx";
import type { DeactivatedQuietAgents } from "../../unread/index.ts";
import type { Identities } from "../../composer/index.ts";
import { IdentityConfirm } from "./identity-confirm.tsx";
import { ReactivateRefusal } from "./reactivate-refusal.tsx";
import { RowButton } from "../../design-system/feed.tsx";
import { textOf } from "../../text/index.ts";
import { useCallback } from "react";

type DeactivatedQuietAgent = ComponentProps<typeof DeactivatedQuietAgentRow>["entry"];

interface UnreadDeactivatedQuietAgentRowProps {
  readonly entry: DeactivatedQuietAgent;
  readonly entries: Pick<DeactivatedQuietAgents, "markRead">;
  readonly identities: Pick<Identities, "actions">;
  readonly asking: Pick<AskedRows<DeactivatedQuietAgent["id"], DeactivatedQuietAgent>, "ask" | "closed">;
}

export function UnreadDeactivatedQuietAgentRow(props: UnreadDeactivatedQuietAgentRowProps): ReactNode {
  const { asking, entries, entry } = props;
  const actions = props.identities.actions(entry.identity.name);
  const handleReactivate = useCallback(() => {
    asking.ask(entry);
    actions.ask.reactivate();
  }, [actions, asking, entry]);
  const handleCloseFocused = useCallback(() => {
    if (actions.snapshot().confirming === null) {
      asking.closed(entry.id);
    }
  }, [actions, asking, entry]);
  const handleMarkRead = useCallback(() => {
    entries.markRead(entry.id);
  }, [entries, entry]);
  return (
    <DeactivatedQuietAgentRow entry={entry}>
      {!entry.read && (
        <ButtonRow>
          <RowButton onClick={handleReactivate}>{textOf("unreadDeactivatedQuietAgentRow.reactivate")}</RowButton>
          <RowButton onClick={handleMarkRead}>{textOf("unreadDeactivatedQuietAgentRow.markRead")}</RowButton>
        </ButtonRow>
      )}
      <ReactivateRefusal actions={actions} />
      <IdentityConfirm actions={actions} identity={entry.identity} onCloseFocused={handleCloseFocused} />
    </DeactivatedQuietAgentRow>
  );
}
