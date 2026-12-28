import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { Refusal } from "../../sdk/index.ts";

interface SectionRefusalProps {
  readonly refusal: Refusal | null;
}

export function SectionRefusal(props: SectionRefusalProps): ReactNode {
  const { refusal } = props;
  return refusal !== null && <Alert>{`Couldn't change the Section (${refusal.code}): ${refusal.message}`}</Alert>;
}
