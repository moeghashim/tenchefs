import { ComboboxField, LabelledBlock } from "../../design-system/controls.tsx";
import type { Identity, IdentityName, RoleName } from "../../sdk/index.ts";
import { Alert } from "../../design-system/content.tsx";
import type { Keymap } from "../../keymap/index.ts";
import { MemberSuggestions } from "./member-suggestions.tsx";
import type { ReactNode } from "react";
import type { RoleMemberBox } from "../../board/index.ts";
import { useAddMemberBox } from "./use-add-member-box.ts";

const TEXT = {
  failed: "Couldn't change the members",
  label: "Add member",
  placeholder: "Search people and agents",
} as const;
const NONE = 0;

interface AddMemberBoxProps {
  readonly memberBox: RoleMemberBox;
  readonly everyone: readonly Identity[];
  readonly keymap: Keymap;
  readonly members: readonly IdentityName[];
  readonly role: RoleName;
}

function failedOf(shown: ReturnType<typeof useAddMemberBox>): string | null {
  const { sending } = shown;
  if (sending.status !== "failed") {
    return null;
  }
  return `${TEXT.failed} (${sending.code}): ${sending.message}`;
}

export function AddMemberBox(props: AddMemberBoxProps): ReactNode {
  const shown = useAddMemberBox(props);
  const { add: handleAdd, edit: handleEdit } = shown;
  const expanded = shown.options.length > NONE;
  const failed = failedOf(shown);
  return (
    <LabelledBlock control={shown.box} label={TEXT.label}>
      <ComboboxField
        active={shown.highlighted}
        box={shown.box}
        defaultValue=""
        expanded={expanded}
        keys={props.keymap.shortcutOf("addHighlighted").keys}
        label={TEXT.label}
        list={shown.list}
        onEdit={handleEdit}
        placeholder={TEXT.placeholder}
      />
      {expanded && (
        <MemberSuggestions
          highlighted={shown.highlighted}
          list={shown.list}
          onAdd={handleAdd}
          options={shown.options}
        />
      )}
      {failed !== null && <Alert>{failed}</Alert>}
    </LabelledBlock>
  );
}
