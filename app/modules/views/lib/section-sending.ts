import type { SectionEditingSnapshot } from "../../board/index.ts";
import { textOf } from "../../text/index.ts";

type SectionSending = SectionEditingSnapshot["sending"];

type Failed =
  | "sectionDeleteConfirm.failed"
  | "sectionNameDialog.create.failed"
  | "sectionNameDialog.rename.failed"
  | "sectionPlaceDialog.failed";

interface SendingFailed {
  readonly failed: Failed;
  readonly sending: SectionSending;
}

function sendingError({ failed, sending }: SendingFailed): string | null {
  if (sending.status !== "failed") {
    return null;
  }
  return textOf(failed, { code: sending.code, message: sending.message });
}

export { type SectionSending, sendingError };
