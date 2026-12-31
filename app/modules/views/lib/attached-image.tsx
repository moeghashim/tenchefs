import { AttachmentImage, ImageThumbnail } from "../../design-system/messages.tsx";
import { assetUrl, imageBoxOf } from "./attachment-text.ts";
import type { AttachmentViewProps } from "./attachment-view-props.ts";
import type { ReactNode } from "react";

export function AttachedImage({ at, attachment, linked }: AttachmentViewProps): ReactNode {
  const size = imageBoxOf(attachment);
  const src = assetUrl(attachment);
  if (!linked) {
    return <AttachmentImage name={attachment.name} size={size} small src={src} />;
  }
  return <ImageThumbnail at={at} name={attachment.name} size={size} src={src} />;
}
