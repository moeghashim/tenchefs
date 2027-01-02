import { InputField, LineForm } from "../../design-system/controls.tsx";
import type { Session, SetupLinkState } from "../../board/index.ts";
import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useCallback } from "react";

interface SetupLinkFormProps {
  readonly secret: string;
  readonly setupLink: Session["setupLink"];
  readonly state: SetupLinkState;
}

function refusalLine({ outcome }: SetupLinkState): string | null {
  if (outcome.status !== "refused") {
    return null;
  }
  return textOf("setupLinkForm.couldntSetUpTheAdmin", { code: outcome.refusal.code, message: outcome.refusal.message });
}

export function SetupLinkForm(props: SetupLinkFormProps): ReactNode {
  const { secret, setupLink, state } = props;
  const handleEdit = setupLink.editName;
  const handleEditDisplayName = setupLink.editDisplayName;
  const handleRedeem = useCallback(() => {
    setupLink.redeem(secret);
  }, [secret, setupLink]);
  const refusal = refusalLine(state);
  return (
    <LineForm
      field={textOf("setupLinkForm.field")}
      label={textOf("setupLinkForm.label")}
      onEdit={handleEdit}
      onSubmit={handleRedeem}
      saving={state.outcome.status === "redeeming"}
      submit={textOf("setupLinkForm.submit")}
      submitLast
      value={state.name}
    >
      <InputField
        error={null}
        help={textOf("setupLinkForm.displayNameHelp")}
        kind="text"
        label={textOf("setupLinkForm.displayName")}
        onEdit={handleEditDisplayName}
        required={false}
        value={state.displayName}
      />
      {refusal !== null && <Alert>{refusal}</Alert>}
    </LineForm>
  );
}
