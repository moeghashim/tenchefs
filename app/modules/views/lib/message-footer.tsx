import type { ChannelMessagesState, Scheduling } from "../../board/index.ts";
import type { ComponentProps, ReactNode } from "react";
import { labelled, textOf } from "../../text/index.ts";
import { useMemo, useSyncExternalStore } from "react";
import type { Draft } from "../../composer/index.ts";
import { MessageBox } from "./message-box.tsx";
import { ScheduleConfirmation } from "./schedule-confirmation.tsx";
import { ScheduleDialog } from "./schedule-dialog.tsx";
import { WebhookCommandPrompt } from "./webhook-command-prompt.tsx";
import { WebhookCommandsRefusal } from "./webhook-commands-refusal.tsx";
import { useScheduleCommand } from "./use-schedule-command.ts";

interface MessageFooterProps {
  readonly channel: ComponentProps<typeof ScheduleDialog>["channel"];
  readonly scheduling: Scheduling;
  readonly draft: Draft;
  readonly keymap: ComponentProps<typeof WebhookCommandPrompt>["keymap"];
  readonly state: ChannelMessagesState;
}

export function MessageFooter(props: MessageFooterProps): ReactNode {
  const { channel, draft, scheduling, state } = props;
  const { webhookCommand: command, returned } = useSyncExternalStore(draft.subscribe, draft.snapshot);
  const text = useMemo(
    () => ({ field: textOf("messageFooter.field"), form: textOf("messageFooter.form"), posts: "message" }) as const,
    [],
  );
  const handleBack = draft.unpickWebhookCommand;
  const handlers = useScheduleCommand({
    channel,
    draft,
    form: textOf("messageFooter.form"),
    scheduling,
    shown: command === null && state.status === "loaded",
  });
  const handlePost = handlers.post;
  const handleSaved = handlers.saved;
  if (state.status !== "loaded") {
    return null;
  }
  return (
    <>
      {command === null && (
        <MessageBox draft={draft} focused={returned} onPost={handlePost} post={state.post} text={text} />
      )}
      {command !== null && (
        <WebhookCommandPrompt
          call={state.call}
          callData={state.callData}
          calls={handlers.calls}
          webhookCommand={command}
          keymap={props.keymap}
          onBack={handleBack}
          onCancel={handleSaved}
          onDone={handleSaved}
        />
      )}
      <WebhookCommandsRefusal />
      <ScheduleConfirmation channel={channel} scheduling={scheduling} thread={null} />
      <ScheduleDialog
        cancelled={`main form${labelled("messageFooter.form")} textarea`}
        channel={channel}
        onSaved={handleSaved}
        scheduling={scheduling}
        thread={null}
      />
    </>
  );
}
