import { Muted } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { TriggerResult } from "../../sdk/index.ts";
import { answerTextOf } from "./trigger-answer.ts";
import { textOf } from "../../text/index.ts";
import { useTimeAgo } from "./use-time-ago.ts";

interface TriggerLastCallProps {
  readonly result: TriggerResult;
}

function answerOf(result: TriggerResult): string {
  return answerTextOf({ answer: result, silent: "" });
}

function lastCallText(result: TriggerResult, ago: string): string {
  if (result.skipped === "agent_session_live") {
    return textOf("triggerLastCall.skipped", { ago });
  }
  if (result.ok) {
    return textOf("triggerLastCall.succeeded", { ago, answer: answerOf(result) });
  }
  return textOf("triggerLastCall.failed", { ago, answer: answerOf(result) });
}

export function TriggerLastCall(props: TriggerLastCallProps): ReactNode {
  const ago = useTimeAgo(props.result.at);
  return <Muted>{lastCallText(props.result, ago)}</Muted>;
}
