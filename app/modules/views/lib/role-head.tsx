import type { ReactNode } from "react";
import { RoleActions } from "./role-actions.tsx";
import type { RoleDialogs } from "../../board/index.ts";
import type { RoleName } from "../../sdk/index.ts";
import { RoleTitle } from "../../design-system/content.tsx";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";

interface RoleHeadProps {
  readonly detail: string | null;
  readonly dialogs: RoleDialogs;
  readonly editable: RoleName | null;
  readonly name: string;
}

export function RoleHead(props: RoleHeadProps): ReactNode {
  const { editable } = props;
  return (
    <RoleTitle
      backHref={hrefOf({ name: "roles" })}
      backLabel={textOf("roleHead.back")}
      detail={props.detail ?? textOf("roleHead.unknown")}
      name={props.name}
    >
      {editable !== null && <RoleActions dialogs={props.dialogs} role={editable} />}
    </RoleTitle>
  );
}
