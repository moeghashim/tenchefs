import { Avatar } from "./avatar.tsx";
import type { ReactNode } from "react";
import { RoleMark } from "./role-mark.tsx";
import type { SuggestionOptionParts } from "./avatar-parts.ts";

const SIGN = 1;

function shownName(parts: SuggestionOptionParts): string {
  if (parts.role) {
    return parts.option.slice(SIGN);
  }
  return parts.option;
}

export function SuggestionOption(parts: SuggestionOptionParts): ReactNode {
  const { identity, presence } = parts;
  return (
    <>
      {identity !== null && <Avatar agent={identity.agent} name={identity.name} presence={presence} size="tiny" />}
      {parts.role && <RoleMark />}
      <span>{shownName(parts)}</span>
      {parts.detail !== null && <span className="truncate text-xs text-muted-foreground">{parts.detail}</span>}
    </>
  );
}
