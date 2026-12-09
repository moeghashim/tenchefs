import { Button } from "../../design-system/controls.tsx";
import type { Identity } from "../../sdk/index.ts";
import type { IdentityActions } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";

const TEXT = { makeNoReply: "Make no-reply", removeNoReply: "Make agent again" } as const;

interface NoReplyButtonProps {
  readonly actions: IdentityActions;
  readonly agent: Identity;
}

function isMadeNoReply(agent: Identity): boolean {
  return agent.kind === "agent" && agent.noReply === true;
}

function askOf({ actions, agent }: NoReplyButtonProps): () => void {
  if (isMadeNoReply(agent)) {
    return actions.ask.removeNoReply;
  }
  return actions.ask.makeNoReply;
}

function labelOf(agent: Identity): string {
  if (isMadeNoReply(agent)) {
    return TEXT.removeNoReply;
  }
  return TEXT.makeNoReply;
}

export function NoReplyButton(props: NoReplyButtonProps): ReactNode {
  const { actions, agent } = props;
  const state = useSyncExternalStore(actions.subscribe, actions.snapshot);
  const handleAsk = askOf(props);
  return (
    <Button disabled={state.action.status === "sending"} onClick={handleAsk}>
      {labelOf(agent)}
    </Button>
  );
}
