import { Button } from "../../design-system/controls.tsx";
import type { Identities } from "../../composer/index.ts";
import { Notice } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface IdentityDeletedNoticeProps {
  readonly identities: Identities;
}

export function IdentityDeletedNotice(props: IdentityDeletedNoticeProps): ReactNode {
  const { deletion } = props.identities;
  const notice = useSyncExternalStore(deletion.subscribe, deletion.snapshot);
  const handleDismiss = deletion.dismiss;
  if (notice === null) {
    return null;
  }
  return (
    <Notice>
      <span>{textOf("identityDeletedNotice.wasDeletedSoItsProfile", { notice })}</span>
      <Button onClick={handleDismiss}>{textOf("identityDeletedNotice.dismiss")}</Button>
    </Notice>
  );
}
