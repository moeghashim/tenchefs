import { Avatar } from "./avatar.tsx";
import type { ReactNode } from "react";
import type { RoleRowMember } from "./members-parts.ts";

interface RoleRowFacesParts {
  readonly members: readonly RoleRowMember[];
}

export function RoleRowFaces(parts: RoleRowFacesParts): ReactNode {
  return (
    <span className="isolate flex -space-x-1">
      {parts.members.map((member) => (
        <Avatar agent={member.agent} key={member.name} name={member.name} presence={null} size="tiny" />
      ))}
    </span>
  );
}
