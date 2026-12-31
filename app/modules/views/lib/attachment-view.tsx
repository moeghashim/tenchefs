import { AttachedFile } from "./attached-file.tsx";
import { AttachedImage } from "./attached-image.tsx";
import type { AttachmentViewProps } from "./attachment-view-props.ts";
import type { ReactNode } from "react";
import { isShownAsImage } from "./attachment-text.ts";

export function AttachmentView({ at, attachment, linked }: AttachmentViewProps): ReactNode {
  if (isShownAsImage(attachment)) {
    return <AttachedImage at={at} attachment={attachment} linked={linked} />;
  }
  return <AttachedFile attachment={attachment} linked={linked} />;
}
