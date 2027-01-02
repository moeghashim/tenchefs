import type { ApprovalRequestDetails, ApprovalRequestKind } from "../../logins/index.ts";
import { Muted } from "../../design-system/content.tsx";
import type { PlainTextKey } from "../../text/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useTimeAgo } from "./use-time-ago.ts";

const KINDS = {
  agent_join: "approvalDetails.agentJoin",
  browser: "approvalDetails.browser",
  terminal: "approvalDetails.terminal",
} as const satisfies Readonly<Record<ApprovalRequestKind, PlainTextKey>>;

function ipText(ip: string | null): string {
  if (ip === null) {
    return textOf("approvalDetails.noIp");
  }
  return textOf("approvalDetails.ip", { ip });
}

interface ApprovalRequestDetailsProps {
  readonly details: ApprovalRequestDetails;
}

export function ApprovalRequestDetailsView(props: ApprovalRequestDetailsProps): ReactNode {
  const { details } = props;
  const started = useTimeAgo(details.createdAt);
  return (
    <>
      <Muted>{textOf(KINDS[details.kind])}</Muted>
      <Muted>{textOf("approvalDetails.from", { where: details.where })}</Muted>
      <Muted>{ipText(details.clientIp ?? null)}</Muted>
      <Muted>{textOf("approvalDetails.started", { ago: started })}</Muted>
    </>
  );
}
