import { AudioPlayer, FileChip, VideoPlayer } from "../../design-system/messages.tsx";
import { playerOf, shownFileOf } from "./attachment-text.ts";
import type { AttachmentViewProps } from "./attachment-view-props.ts";
import type { ReactNode } from "react";

function hrefOf(src: string, linked: boolean): string | null {
  if (!linked) {
    return null;
  }
  return src;
}

export function AttachedFile({ attachment, linked }: Omit<AttachmentViewProps, "at">): ReactNode {
  const { detail, name, src } = shownFileOf(attachment);
  const player = playerOf(attachment);
  if (linked && player === "video") {
    return <VideoPlayer detail={detail} name={name} src={src} />;
  }
  if (linked && player === "audio") {
    return <AudioPlayer detail={detail} name={name} src={src} />;
  }
  return <FileChip detail={detail} href={hrefOf(src, linked)} name={name} />;
}
