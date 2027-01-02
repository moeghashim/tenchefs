import type { DeleteOutcome, MessageDeleting } from "../../board/index.ts";
import { countedText, textOf } from "../../text/index.ts";
import type { Message } from "../../sdk/index.ts";

const NONE = 0;
function titleOf(message: Message): string {
  if (message.kind !== "top-level" || message.replyCount === NONE) {
    return textOf("messageDelete.message");
  }
  return countedText({ count: message.replyCount, key: "messageDelete.thread" });
}

function refusalWords(deleting: MessageDeleting): string | null {
  if (deleting.refusal === null) {
    return null;
  }
  return textOf("messageDelete.failed", { message: deleting.refusal.message });
}

function outcomeWords(outcome: DeleteOutcome): string {
  if ("deleted" in outcome) {
    return textOf("messageDelete.deleted");
  }
  return textOf("messageDelete.failed", { message: outcome.refusal.message });
}

export { outcomeWords, refusalWords, titleOf };
