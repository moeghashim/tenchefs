import { ItemRow, Muted } from "../../design-system/content.tsx";
import { postgresBackupWarning, updateAvailableText, updateFailedText } from "../../releases/index.ts";
import type { ReactNode } from "react";
import type { UpdateAlert } from "../../sdk/index.ts";
import { UpdateAlertButtons } from "./update-alert-buttons.tsx";
import { useTimeAgo } from "./use-time-ago.ts";

const TEXT = { update: "Update with " } as const;

interface UpdateAlertRowProps {
  readonly alert: UpdateAlert;
  readonly onUpdate: (() => void) | undefined;
  readonly children?: ReactNode;
}

function lineOf({ update }: UpdateAlert): string {
  const failed = update.failed ?? null;
  if (failed === null) {
    return updateAvailableText(update);
  }
  return updateFailedText({ ...update, failed });
}

export function UpdateAlertRow(props: UpdateAlertRowProps): ReactNode {
  const { update } = props.alert;
  const raised = useTimeAgo(props.alert.raisedAt);
  return (
    <ItemRow>
      <span className="text-sm">{lineOf(props.alert)}</span>
      {update.database === "postgres" && <Muted>{postgresBackupWarning}</Muted>}
      <Muted>{raised}</Muted>
      {!update.inPlace && <Muted>{`${TEXT.update}${update.command}`}</Muted>}
      <UpdateAlertButtons onUpdate={props.onUpdate} update={update}>
        {props.children}
      </UpdateAlertButtons>
    </ItemRow>
  );
}
