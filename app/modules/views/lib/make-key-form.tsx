import { InputField, LineForm } from "../../design-system/controls.tsx";
import type { AgentKeys } from "../../composer/index.ts";
import { Alert } from "../../design-system/content.tsx";
import type { IdentityName } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { makingAlert } from "./key-words.ts";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface MakeKeyFormProps {
  readonly keys: AgentKeys;
  readonly name: IdentityName;
}

export function MakeKeyForm(props: MakeKeyFormProps): ReactNode {
  const { keys } = props;
  const state = useSyncExternalStore(keys.subscribe, keys.snapshot);
  const handleEditName = keys.editName;
  const handleEditExpiry = keys.editExpiry;
  const handleMake = keys.make;
  const failed = makingAlert(state);
  return (
    <LineForm
      field={textOf("makeKeyForm.field")}
      label={textOf("makeKeyForm.makeAKeyFor", { name: props.name })}
      onEdit={handleEditName}
      onSubmit={handleMake}
      saving={state.making.status === "sending"}
      submit={textOf("makeKeyForm.submit")}
      submitLast
      value={state.keyName}
    >
      <InputField
        error={null}
        help={textOf("makeKeyForm.expiryHelp")}
        kind="text"
        label={textOf("makeKeyForm.expiry")}
        onEdit={handleEditExpiry}
        required={false}
        value={state.expiresIn}
      />
      {failed !== null && <Alert>{failed}</Alert>}
    </LineForm>
  );
}
