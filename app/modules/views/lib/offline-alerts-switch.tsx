import { useCallback, useSyncExternalStore } from "react";
import { Alert } from "../../design-system/content.tsx";
import type { IdentityActions } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { SwitchField } from "../../design-system/controls.tsx";
import { textOf } from "../../text/index.ts";

interface OfflineAlertsSwitchProps {
  readonly actions: IdentityActions;
  readonly on: boolean;
}

type State = ReturnType<IdentityActions["snapshot"]>;

function refusalOf({ alertsChange }: State): string | null {
  if (alertsChange.status === "failed") {
    return textOf("offlineAlertsSwitch.couldntChangeOfflineAlerts", {
      code: alertsChange.code,
      message: alertsChange.message,
    });
  }
  return null;
}

export function OfflineAlertsSwitch(props: OfflineAlertsSwitchProps): ReactNode {
  const { actions } = props;
  const state = useSyncExternalStore(actions.subscribe, actions.snapshot);
  const handleTurn = useCallback(
    (_value: string, on: boolean) => {
      actions.turnOfflineAlerts(on);
    },
    [actions],
  );
  const refusal = refusalOf(state);
  return (
    <>
      <SwitchField
        hint={textOf("offlineAlertsSwitch.hint")}
        label={textOf("offlineAlertsSwitch.label")}
        on={props.on}
        onTurn={handleTurn}
        value="offline-alerts"
      />
      {refusal !== null && <Alert>{refusal}</Alert>}
    </>
  );
}
