import { Form, SubmitButton, TextField } from "../../design-system/controls.tsx";
import type { ApprovalCode } from "../../board/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface ApprovalCodeFormProps {
  readonly approvalCode: ApprovalCode;
}

export function ApprovalCodeForm(props: ApprovalCodeFormProps): ReactNode {
  const handleType = props.approvalCode.type;
  return (
    <Form field="code" label={textOf("approvalCodeForm.form")} onSubmit={handleType}>
      <TextField focused kind="text" label={textOf("approvalCodeForm.field")} name="code" />
      <SubmitButton>{textOf("approvalCodeForm.button")}</SubmitButton>
    </Form>
  );
}
