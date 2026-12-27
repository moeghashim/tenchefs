import type { MessageId } from "../../sdk/index.ts";

type MarkUnread = (messageId: MessageId) => void;

interface MarkingUnread {
  readonly markUnread: MarkUnread;
  readonly onMarkUnread: (listener: MarkUnread) => () => void;
}

function createMarkingUnread(send: MarkUnread): MarkingUnread {
  const listeners = new Set<MarkUnread>();
  return {
    markUnread: (messageId) => {
      for (const listener of listeners) {
        listener(messageId);
      }
      send(messageId);
    },
    onMarkUnread: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export { createMarkingUnread };
