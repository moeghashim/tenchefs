import { FileChip } from "./file-chip.tsx";
import type { PlayerParts } from "./attachment-parts.ts";
import type { ReactNode } from "react";

export function AudioPlayer(parts: PlayerParts): ReactNode {
  return (
    <div className="flex max-w-full flex-wrap items-center gap-2">
      <audio
        aria-label={parts.name}
        className="block w-75 max-w-full rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        controls
        preload="metadata"
        src={parts.src}
      />
      <FileChip detail={parts.detail} href={parts.src} name={parts.name} />
    </div>
  );
}
