import { CheckField, InputField } from "../../design-system/controls.tsx";
import type { PersonCreation } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface AddPersonFieldsProps {
  readonly creation: PersonCreation;
}

export function AddPersonFields(props: AddPersonFieldsProps): ReactNode {
  const { creation } = props;
  const { admin, displayName, name } = useSyncExternalStore(creation.subscribe, creation.snapshot);
  const handleName = creation.editName;
  const handleDisplayName = creation.editDisplayName;
  const handleAdmin = creation.turnAdmin;
  return (
    <>
      <InputField
        error={null}
        help={textOf("addPersonFields.nameHelp")}
        kind="text"
        label={textOf("addPersonFields.name")}
        onEdit={handleName}
        required
        value={name}
      />
      <InputField
        error={null}
        help={textOf("addPersonFields.displayNameHelp")}
        kind="text"
        label={textOf("addPersonFields.displayName")}
        onEdit={handleDisplayName}
        required={false}
        value={displayName}
      />
      <CheckField
        checked={admin}
        error={null}
        help={textOf("addPersonFields.adminHelp")}
        label={textOf("addPersonFields.admin")}
        onEdit={handleAdmin}
        required={false}
      />
    </>
  );
}
