import type { Identity, RoleName } from "../../sdk/index.ts";
import { Muted } from "../../design-system/content.tsx";
import { NavList } from "../../design-system/layout.tsx";
import { ProfileLinks } from "./profile-links.tsx";
import type { ReactNode } from "react";
import type { RoleMemberBox } from "../../board/index.ts";
import { RoleMemberRow } from "./role-member-row.tsx";
import type { Route } from "../../paths/index.ts";
import { nextFocusOf } from "./member-focus.ts";
import { textOf } from "../../text/index.ts";

const FIRST = 0;
const NONE = 0;
const ONE = 1;

interface RoleMemberListProps {
  readonly editable: RoleName | null;
  readonly memberBox: RoleMemberBox;
  readonly members: readonly Identity[];
  readonly route: Route;
}

export function RoleMemberList(props: RoleMemberListProps): ReactNode {
  const { editable, memberBox, members, route } = props;
  if (members.length === NONE) {
    return <Muted>{textOf("roleMemberList.none")}</Muted>;
  }
  return (
    <ProfileLinks route={route}>
      <NavList label={textOf("roleMemberList.list")}>
        {members.map((identity, at) => (
          <RoleMemberRow
            editable={editable}
            identity={identity}
            key={identity.name}
            memberBox={memberBox}
            next={nextFocusOf({ after: members.at(at + ONE) ?? null, route })}
            tabbable={at === FIRST}
          />
        ))}
      </NavList>
    </ProfileLinks>
  );
}
