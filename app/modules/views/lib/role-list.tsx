import { ListArea, NavList } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import { RoleRow } from "../../design-system/content.tsx";
import type { roleRowsOf } from "./role-rows.ts";
import { textOf } from "../../text/index.ts";

interface RoleListProps {
  readonly rows: ReturnType<typeof roleRowsOf>;
}

export function RoleList(props: RoleListProps): ReactNode {
  return (
    <ListArea label={textOf("roleList.area")}>
      <NavList label={textOf("roleList.list")}>
        {props.rows.map((row) => (
          <RoleRow
            automatic={row.automatic}
            detail={row.detail}
            href={row.href}
            key={row.name}
            members={row.members}
            name={row.name}
          />
        ))}
      </NavList>
    </ListArea>
  );
}
