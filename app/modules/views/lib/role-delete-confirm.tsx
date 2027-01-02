import type { RoleDialogs, RoleSending } from "../../board/index.ts";
import { labelled, textOf } from "../../text/index.ts";
import { useCallback, useContext } from "react";
import { ConfirmDialog } from "../../design-system/controls.tsx";
import { LandingContext } from "../../landing/index.ts";
import type { ReactNode } from "react";
import type { RoleName } from "../../sdk/index.ts";
import { hrefOf } from "../../paths/index.ts";

function rolesTab(): string {
  return `nav${labelled("membersTabs.label")} a[href="${hrefOf({ name: "roles" })}"]`;
}

interface RoleDeleteConfirmProps {
  readonly dialogs: RoleDialogs;
  readonly role: RoleName;
  readonly sending: RoleSending;
}

function errorOf(sending: RoleSending): string | null {
  if (sending.status !== "failed") {
    return null;
  }
  return textOf("roleDeleteConfirm.failed", { code: sending.code, message: sending.message });
}

export function RoleDeleteConfirm(props: RoleDeleteConfirmProps): ReactNode {
  const { dialogs, sending } = props;
  const { watch } = useContext(LandingContext);
  const handleCancel = dialogs.close;
  const handleConfirm = useCallback(() => {
    dialogs.submit(() => {
      globalThis.location.hash = hrefOf({ name: "roles" });
      watch(rolesTab());
    });
  }, [dialogs, watch]);
  return (
    <ConfirmDialog
      body={textOf("roleDeleteConfirm.body")}
      confirm={textOf("roleDeleteConfirm.confirm")}
      destructive
      error={errorOf(sending)}
      onCancel={handleCancel}
      onConfirm={handleConfirm}
      open
      pending={sending.status === "sending"}
      returnTo={rolesTab()}
      title={textOf("roleDeleteConfirm.delete", { role: props.role })}
    />
  );
}
