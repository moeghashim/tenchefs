import type { SectionEditingSnapshot } from "../../board/index.ts";

type SectionSending = SectionEditingSnapshot["sending"];

interface SendingFailed {
  readonly failed: string;
  readonly sending: SectionSending;
}

function sendingError({ failed, sending }: SendingFailed): string | null {
  if (sending.status !== "failed") {
    return null;
  }
  return `${failed} (${sending.code}): ${sending.message}`;
}

export { type SectionSending, sendingError };
