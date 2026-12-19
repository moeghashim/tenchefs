import { AvatarFace } from "./avatar-face.tsx";
import type { AvatarParts } from "./avatar-parts.ts";
import { PresenceDot } from "./presence-dot.tsx";
import type { ReactNode } from "react";

const DOT_PLACES = { large: "avatar", small: "avatar", tiny: "tinyAvatar" } as const;

export function Avatar(parts: AvatarParts): ReactNode {
  const { presence } = parts;
  const size = parts.size ?? "small";
  return (
    <span className="relative inline-flex h-fit shrink-0">
      <AvatarFace agent={parts.agent} name={parts.name} size={size} />
      {presence !== null && (
        <PresenceDot
          noReply={presence.noReply}
          label={presence.label}
          name={parts.name}
          online={presence.online}
          place={DOT_PLACES[size]}
          spoken={presence.spoken}
          unreachable={presence.unreachable}
          warning={presence.warning}
        />
      )}
    </span>
  );
}
