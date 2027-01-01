import { CheckField, InputField } from "../../design-system/controls.tsx";
import type { PersonCreation } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";

const TEXT = {
  admin: "Admin",
  adminHelp: "An admin adds people and manages everyone on the board.",
  displayName: "Display name",
  displayNameHelp: "Optional: the name shown beside their @name, such as 'Ada Lovelace'.",
  name: "Name",
  nameHelp: "Their @name: lowercase letters, digits or -.",
} as const;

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
        help={TEXT.nameHelp}
        kind="text"
        label={TEXT.name}
        onEdit={handleName}
        required
        value={name}
      />
      <InputField
        error={null}
        help={TEXT.displayNameHelp}
        kind="text"
        label={TEXT.displayName}
        onEdit={handleDisplayName}
        required={false}
        value={displayName}
      />
      <CheckField
        checked={admin}
        error={null}
        help={TEXT.adminHelp}
        label={TEXT.admin}
        onEdit={handleAdmin}
        required={false}
      />
    </>
  );
}
