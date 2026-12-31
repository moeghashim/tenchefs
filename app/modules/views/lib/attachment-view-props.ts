import type { Attachment } from "../../sdk/index.ts";

interface AttachmentViewProps {
  readonly at: number;
  readonly attachment: Attachment;
  readonly linked: boolean;
}

export type { AttachmentViewProps };
