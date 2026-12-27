import type { ChannelName, MessageId, ThreadSummary } from "../../sdk/index.ts";
import { useThreadSummary } from "./use-board.ts";

interface LinkedPlace {
  readonly channel: ChannelName;
  readonly id: MessageId;
}

export function useLinkedThread({ channel, id }: LinkedPlace): ThreadSummary | null {
  const summary = useThreadSummary(id);
  if (summary === null || summary.id !== id || summary.channel !== channel) {
    return null;
  }
  return summary;
}
