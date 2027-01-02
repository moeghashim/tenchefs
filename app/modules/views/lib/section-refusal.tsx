import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { Refusal } from "../../sdk/index.ts";
import { textOf } from "../../text/index.ts";

interface SectionRefusalProps {
  readonly refusal: Refusal | null;
}

export function SectionRefusal(props: SectionRefusalProps): ReactNode {
  const { refusal } = props;
  return (
    refusal !== null && (
      <Alert>
        {textOf("sectionRefusal.couldntChangeTheSection", { code: refusal.code, message: refusal.message })}
      </Alert>
    )
  );
}
