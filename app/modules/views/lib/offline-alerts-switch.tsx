import { useCallback, useSyncExternalStore } from "react";
import { Alert } from "../../design-system/content.tsx";
import type { IdentityActions } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { SwitchField } from "../../design-system/controls.tsx";

const TEXT = {
  hint: "Turn off for agents that are expected to go offline, like one on a laptop.",
  label: "Offline alerts",
} as const;

interface OfflineAlertsSwitchProps {
  readonly actions: IdentityActions;
  readonly on: boolean;
}

type State = ReturnType<IdentityActions["snapshot"]>;

function refusalOf({ alertsChange }: State): string | null {
  if (alertsChange.status === "failed") {
    return `Couldn't change offline alerts (${alertsChange.code}): ${alertsChange.message}`;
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
      <SwitchField hint={TEXT.hint} label={TEXT.label} on={props.on} onTurn={handleTurn} value="offline-alerts" />
      {refusal !== null && <Alert>{refusal}</Alert>}
    </>
  );
}
