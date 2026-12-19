import { IdentityRowLink } from "./identity-row-link.tsx";
import { MemberRemove } from "./member-remove.tsx";
import type { MemberRowParts } from "./members-parts.ts";
import { PersonMenu } from "./person-menu.tsx";
import type { ReactNode } from "react";

export function MemberRow(parts: MemberRowParts): ReactNode {
  const { remove } = parts;
  return (
    <li className="flex items-center gap-2 pr-1">
      <PersonMenu inline={false} moreInTabOrder={false} name={parts.name} profileHref={parts.href}>
        <IdentityRowLink row={parts} />
      </PersonMenu>
      {remove !== null && <MemberRemove removal={remove} />}
    </li>
  );
}
