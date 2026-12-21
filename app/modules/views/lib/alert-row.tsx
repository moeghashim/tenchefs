import type { InboxAlert, PublicId } from "../../sdk/index.ts";
import { isLoginAlert, isUpdateAlert } from "./alert-text.ts";
import { LoginAlertRow } from "./login-alert-row.tsx";
import { OfflineAlertRow } from "./offline-alert-row.tsx";
import type { ReactNode } from "react";
import { UpdateAlertRow } from "./update-alert-row.tsx";

interface AlertRowProps {
  readonly alert: InboxAlert;
  readonly onRevoke?: (session: PublicId) => void;
  readonly onUpdate?: () => void;
  readonly children?: ReactNode;
}

export function AlertRow(props: AlertRowProps): ReactNode {
  const { alert } = props;
  if (isLoginAlert(alert)) {
    return (
      <LoginAlertRow alert={alert} onRevoke={props.onRevoke}>
        {props.children}
      </LoginAlertRow>
    );
  }
  if (isUpdateAlert(alert)) {
    return (
      <UpdateAlertRow alert={alert} onUpdate={props.onUpdate}>
        {props.children}
      </UpdateAlertRow>
    );
  }
  return <OfflineAlertRow alert={alert}>{props.children}</OfflineAlertRow>;
}
