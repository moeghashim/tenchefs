import type { CookoutClient, MessageId } from "../../sdk/index.ts";
import type { Held, Queues } from "./messages-held.ts";
import { createThreadReaders } from "./thread-readers.ts";
import { refusalOf } from "../../sdk/index.ts";
import { withEntry } from "./messages-table.ts";
import { withoutSummary } from "./thread-summary-events.ts";

type SummariesClient = Pick<CookoutClient, "getThreadSummary">;

type Readers = ReturnType<typeof createThreadReaders>;

interface ThreadSummaries {
  readonly show: (id: MessageId, listener: () => void) => () => void;
  readonly back: () => void;
}

interface SummariesOptions {
  readonly client: SummariesClient;
  readonly held: Held;
  readonly queues: Queues;
}

const NOT_FOUND = "message_not_found";

async function readSummary({ client, held }: Omit<SummariesOptions, "queues">, id: MessageId): Promise<boolean> {
  try {
    await held.readInto({
      change: (current, { thread }) => ({
        ...current,
        summaries: withEntry({ key: id, map: current.summaries, value: thread }),
      }),
      request: async () => {
        const answer = await client.getThreadSummary(id);
        return answer;
      },
    });
    return true;
  } catch (error: unknown) {
    if (refusalOf(error).code === NOT_FOUND) {
      held.put(withoutSummary({ held: held.current(), id }));
    }
    return false;
  }
}

function createThreadSummaries({ client, held, queues }: SummariesOptions): ThreadSummaries {
  const shown = new Map<MessageId, Readers>();
  const upToDate = new Set<MessageId>();
  function readersOf(id: MessageId): Readers {
    const readers = shown.get(id) ?? createThreadReaders();
    shown.set(id, readers);
    return readers;
  }
  function read(id: MessageId): void {
    upToDate.add(id);
    queues.enqueue(`summary/${String(id)}`, async () => {
      const answered = await readSummary({ client, held }, id);
      if (!answered) {
        upToDate.delete(id);
      }
    });
  }
  return {
    back: () => {
      upToDate.clear();
      for (const [id, readers] of shown) {
        if (readers.any()) {
          read(id);
        }
      }
    },
    show: (id, listener) => {
      const readers = readersOf(id);
      if (!readers.any() && !upToDate.has(id)) {
        read(id);
      }
      readers.add(listener);
      return () => {
        readers.remove(listener);
      };
    },
  };
}

export { type SummariesClient, type ThreadSummaries, createThreadSummaries };
