import { ItemRow, Muted, QuietLink } from "../../design-system/content.tsx";
import { postgresBackupWarning, updateAvailableText } from "../../releases/index.ts";
import { ButtonRow } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import type { UpdateAlert } from "../../sdk/index.ts";
import { useTimeAgo } from "./use-time-ago.ts";

const TEXT = { update: "Update with ", whatsNew: "What's new" } as const;

interface UpdateAlertRowProps {
  readonly alert: UpdateAlert;
  readonly children?: ReactNode;
}

export function UpdateAlertRow(props: UpdateAlertRowProps): ReactNode {
  const { update } = props.alert;
  const raised = useTimeAgo(props.alert.raisedAt);
  return (
    <ItemRow>
      <span className="text-sm">{updateAvailableText(update)}</span>
      {update.database === "postgres" && <Muted>{postgresBackupWarning}</Muted>}
      <Muted>{raised}</Muted>
      <Muted>{`${TEXT.update}${update.command}`}</Muted>
      <ButtonRow>
        <QuietLink href={update.whatsNew}>{TEXT.whatsNew}</QuietLink>
        {props.children}
      </ButtonRow>
    </ItemRow>
  );
}
