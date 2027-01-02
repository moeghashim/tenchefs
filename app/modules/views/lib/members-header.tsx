import type { AgentCreation } from "../../composer/index.ts";
import { CreateAgentButton } from "./create-agent-button.tsx";
import type { MembersTab } from "./members-tab.ts";
import { MembersTabs } from "./members-tabs.tsx";
import { PaneHeader } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface MembersHeaderProps {
  readonly creation: AgentCreation;
  readonly description: string;
  readonly tab: MembersTab;
  readonly children?: ReactNode;
}

export function MembersHeader(props: MembersHeaderProps): ReactNode {
  const { tab } = props;
  return (
    <>
      <PaneHeader description={props.description} sans title={textOf("membersHeader.title")}>
        {tab === "agents" && <CreateAgentButton creation={props.creation} />}
        {props.children}
      </PaneHeader>
      <MembersTabs tab={tab} />
    </>
  );
}
