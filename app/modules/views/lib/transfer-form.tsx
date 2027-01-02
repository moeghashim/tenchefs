import type { IdentityActions } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import { LineForm } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface TransferFormProps {
  readonly actions: IdentityActions;
  readonly name: IdentityName;
}

export function TransferForm(props: TransferFormProps): ReactNode {
  const { actions } = props;
  const state = useSyncExternalStore(actions.subscribe, actions.snapshot);
  const handleEdit = actions.editTransfer;
  const handleTransfer = actions.ask.transfer;
  return (
    <LineForm
      field={textOf("transferForm.field")}
      label={textOf("transferForm.transfer", { name: props.name })}
      onEdit={handleEdit}
      onSubmit={handleTransfer}
      saving={state.action.status === "sending"}
      submit={textOf("transferForm.submit")}
      value={state.transferTo}
    />
  );
}
