import type { CookoutEvent, IsoTime, MessageId } from "../../sdk/index.ts";
import type { ClosingClient } from "./thread-closing.ts";

interface UndoneClosings {
  readonly client: ClosingClient;
  readonly isUndone: (event: CookoutEvent) => boolean;
}

function createUndoneClosings(client: ClosingClient): UndoneClosings {
  const closed = new Map<MessageId, IsoTime>();
  const undone = new Map<MessageId, IsoTime>();
  return {
    client: {
      closeThread: async (id) => {
        const answer = await client.closeThread(id);
        const { closedAt } = answer.message;
        if (typeof closedAt === "string") {
          closed.set(id, closedAt);
        }
        return answer;
      },
      reopenThread: async (id) => {
        const answer = await client.reopenThread(id);
        const closedAt = closed.get(id);
        if (typeof closedAt === "string") {
          undone.set(id, closedAt);
        }
        return answer;
      },
    },
    isUndone: (event) =>
      event.type === "thread" &&
      typeof event.parent.closedAt === "string" &&
      event.parent.closedAt === undone.get(event.parent.id),
  };
}

export { createUndoneClosings };
