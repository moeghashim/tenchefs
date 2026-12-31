import { FileChip } from "./file-chip.tsx";
import type { PlayerParts } from "./attachment-parts.ts";
import type { ReactNode } from "react";
import { pixels } from "./thumbnail-box.ts";

const BOX = pixels({ size: null, small: false });

export function VideoPlayer(parts: PlayerParts): ReactNode {
  return (
    <div className="flex max-w-full flex-wrap items-end gap-2">
      <video
        aria-label={parts.name}
        className="block max-w-full rounded-md border bg-muted object-contain focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        controls
        playsInline
        preload="metadata"
        src={parts.src}
        style={BOX}
      />
      <FileChip detail={parts.detail} href={parts.src} name={parts.name} />
    </div>
  );
}
