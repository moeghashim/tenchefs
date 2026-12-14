import { ListArea, NavList } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import { RoleRow } from "../../design-system/content.tsx";
import type { roleRowsOf } from "./role-rows.ts";

const TEXT = { area: "Roles", list: "Roles" } as const;

interface RoleListProps {
  readonly rows: ReturnType<typeof roleRowsOf>;
}

export function RoleList(props: RoleListProps): ReactNode {
  return (
    <ListArea label={TEXT.area}>
      <NavList label={TEXT.list}>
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
