import {
  ButtonRow,
  Form,
  InputField,
  LinesArea,
  QuietButton,
  SubmitButton,
  TextField,
} from "../../design-system/controls.tsx";
import type { TriggerSettings, TriggerSnapshot } from "../../composer/index.ts";
import { Alert } from "../../design-system/content.tsx";
import type { IdentityName } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { TriggerHeaderNames } from "./trigger-header-names.tsx";
import { TriggerResultLine } from "./trigger-result-line.tsx";
import { savedUrl } from "../../composer/index.ts";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface TriggerFormProps {
  readonly name: IdentityName;
  readonly settings: TriggerSettings;
}

function hasTrigger({ loaded }: TriggerSnapshot): boolean {
  return loaded.status === "loaded" && loaded.trigger !== null;
}

export function TriggerForm(props: TriggerFormProps): ReactNode {
  const { settings } = props;
  const state = useSyncExternalStore(settings.subscribe, settings.snapshot);
  const handleEditUrl = settings.editUrl;
  const handleEditHeaders = settings.editHeaders;
  const handleSave = settings.save;
  const handleClear = settings.clear;
  const saving = state.save.status === "saving";
  return (
    <Form field="token" flush label={textOf("triggerForm.urlOf", { name: props.name })} onSubmit={handleSave}>
      <InputField
        error={null}
        help={textOf("triggerForm.help")}
        kind="text"
        label={textOf("triggerForm.url")}
        onEdit={handleEditUrl}
        required
        value={state.url ?? savedUrl(state.loaded)}
      />
      <TextField label={textOf("triggerForm.token")} name="token" />
      <LinesArea
        label={textOf("triggerForm.headers")}
        name="headers"
        onEdit={handleEditHeaders}
        value={state.headers}
      />
      <TriggerHeaderNames loaded={state.loaded} />
      <ButtonRow>
        <SubmitButton disabled={saving}>{textOf("triggerForm.save")}</SubmitButton>
        {hasTrigger(state) && (
          <QuietButton disabled={saving} onClick={handleClear}>
            {textOf("triggerForm.clear")}
          </QuietButton>
        )}
      </ButtonRow>
      <TriggerResultLine loaded={state.loaded} />
      {state.save.status === "failed" && (
        <Alert>
          {textOf("triggerForm.couldntSaveTheTriggerUrl", { code: state.save.code, message: state.save.message })}
        </Alert>
      )}
    </Form>
  );
}
