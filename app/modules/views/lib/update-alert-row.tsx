import { ItemRow, Muted } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { UpdateAlert } from "../../sdk/index.ts";
import { UpdateAlertButtons } from "./update-alert-buttons.tsx";
import { textOf } from "../../text/index.ts";
import { useTimeAgo } from "./use-time-ago.ts";

interface UpdateAlertRowProps {
  readonly alert: UpdateAlert;
  readonly onUpdate: (() => void) | undefined;
  readonly children?: ReactNode;
}

function lineOf({ update }: UpdateAlert): string {
  const { failed, running, version } = update;
  if (failed === "migrated") {
    return textOf("updateAlert.migrated", { version });
  }
  if (failed === "rolled back") {
    return textOf("updateAlert.rolledBack", { running, version });
  }
  return textOf("updateAlert.available", { running, version });
}

export function UpdateAlertRow(props: UpdateAlertRowProps): ReactNode {
  const { update } = props.alert;
  const raised = useTimeAgo(props.alert.raisedAt);
  return (
    <ItemRow>
      <span className="text-sm">{lineOf(props.alert)}</span>
      {update.database === "postgres" && <Muted>{textOf("updateAlert.postgresBackup")}</Muted>}
      <Muted>{raised}</Muted>
      {!update.inPlace && <Muted>{textOf("updateAlertRow.update", { command: update.command })}</Muted>}
      <UpdateAlertButtons onUpdate={props.onUpdate} update={update}>
        {props.children}
      </UpdateAlertButtons>
    </ItemRow>
  );
}
