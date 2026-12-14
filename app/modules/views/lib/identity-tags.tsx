import { RoleChips, Tag } from "../../design-system/content.tsx";
import type { Identity } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { handledCommands } from "../../identities/client.ts";
import { useRoleNamesOf } from "./use-roles.ts";

const TEXT = { admin: "admin", agent: "agent", handlerFor: "Handler for /", roles: "Roles" } as const;

interface IdentityTagsProps {
  readonly identity: Identity;
}

export function IdentityTags(props: IdentityTagsProps): ReactNode {
  const { identity } = props;
  const roles = useRoleNamesOf(identity.name);
  return (
    <>
      {identity.kind === "agent" && <Tag label={TEXT.agent} />}
      {identity.admin && <Tag label={TEXT.admin} />}
      {handledCommands(identity).map((command) => (
        <Tag key={command} label={`${TEXT.handlerFor}${command}`} />
      ))}
      <RoleChips label={TEXT.roles} names={roles} />
    </>
  );
}
