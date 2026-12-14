import type { RoleDialogs, RoleSending } from "../../board/index.ts";
import { useCallback, useContext } from "react";
import { ConfirmDialog } from "../../design-system/controls.tsx";
import { LandingContext } from "../../landing/index.ts";
import type { ReactNode } from "react";
import type { RoleName } from "../../sdk/index.ts";
import { hrefOf } from "../../paths/index.ts";

const ROLES_TAB = `nav[aria-label="Members"] a[href="${hrefOf({ name: "roles" })}"]`;

const TEXT = {
  body: "Nobody is in it any more, and @ with its name mentions nobody. Messages already posted keep their mentions. This can't be undone.",
  confirm: "Delete",
  failed: "Couldn't delete the role",
} as const;

interface RoleDeleteConfirmProps {
  readonly dialogs: RoleDialogs;
  readonly role: RoleName;
  readonly sending: RoleSending;
}

function errorOf(sending: RoleSending): string | null {
  if (sending.status !== "failed") {
    return null;
  }
  return `${TEXT.failed} (${sending.code}): ${sending.message}`;
}

export function RoleDeleteConfirm(props: RoleDeleteConfirmProps): ReactNode {
  const { dialogs, sending } = props;
  const { watch } = useContext(LandingContext);
  const handleCancel = dialogs.close;
  const handleConfirm = useCallback(() => {
    dialogs.submit(() => {
      globalThis.location.hash = hrefOf({ name: "roles" });
      watch(ROLES_TAB);
    });
  }, [dialogs, watch]);
  return (
    <ConfirmDialog
      body={TEXT.body}
      confirm={TEXT.confirm}
      destructive
      error={errorOf(sending)}
      onCancel={handleCancel}
      onConfirm={handleConfirm}
      open
      pending={sending.status === "sending"}
      returnTo={ROLES_TAB}
      title={`Delete ${props.role}?`}
    />
  );
}
