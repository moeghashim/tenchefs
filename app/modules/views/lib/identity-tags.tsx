import { RoleChips, Tag } from "../../design-system/content.tsx";
import type { Identity } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { handledCommands } from "../../identities/client.ts";
import { isNoReply } from "../../identities/no-replies.ts";
import { textOf } from "../../text/index.ts";
import { useRoleNamesOf } from "./use-roles.ts";

interface IdentityTagsProps {
  readonly identity: Identity;
}

function agentTagOf(agent: Identity): string {
  if (isNoReply(agent)) {
    return textOf("identityTags.noReply");
  }
  return textOf("identityTags.agent");
}

export function IdentityTags(props: IdentityTagsProps): ReactNode {
  const { identity } = props;
  const roles = useRoleNamesOf(identity.name);
  return (
    <>
      {identity.kind === "agent" && <Tag label={agentTagOf(identity)} />}
      {identity.admin && <Tag label={textOf("identityTags.admin")} />}
      {handledCommands(identity).map((command) => (
        <Tag key={command} label={textOf("identityTags.handlerFor", { command })} />
      ))}
      <RoleChips label={textOf("identityTags.roles")} names={roles} />
    </>
  );
}
