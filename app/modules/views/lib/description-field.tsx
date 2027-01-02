import { useCallback, useSyncExternalStore } from "react";
import { Alert } from "../../design-system/content.tsx";
import { AreaForm } from "../../design-system/controls.tsx";
import type { DisplayNameDraft } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { descriptionLength } from "../../identities/client.ts";
import { textOf } from "../../text/index.ts";

interface DescriptionFieldProps {
  readonly draft: DisplayNameDraft;
  readonly saved: string | null;
}

export function DescriptionField(props: DescriptionFieldProps): ReactNode {
  const { draft } = props;
  const state = useSyncExternalStore(draft.subscribe, draft.snapshot);
  const handleEdit = draft.edit;
  const { save } = state;
  const value = state.text ?? props.saved ?? "";
  const handleSave = useCallback(() => {
    draft.save(value);
  }, [draft, value]);
  return (
    <AreaForm
      field={textOf("descriptionField.description")}
      label={textOf("descriptionField.description")}
      limit={descriptionLength.maximum}
      onEdit={handleEdit}
      onSubmit={handleSave}
      saving={save.status === "saving"}
      value={value}
    >
      {save.status === "failed" && (
        <Alert>
          {textOf("descriptionField.couldntSaveTheDescription", { code: save.code, message: save.message })}
        </Alert>
      )}
    </AreaForm>
  );
}
