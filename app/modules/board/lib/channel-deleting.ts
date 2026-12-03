import type { Channel, ChannelName, CookoutClient, Refusal } from "../../sdk/index.ts";
import { refusalOf } from "../../sdk/index.ts";

type ChannelDeletingClient = Pick<CookoutClient, "deleteChannel">;

interface ChannelDeleting {
  readonly asked: ChannelName | null;
  readonly pending: boolean;
  readonly refusal: Refusal | null;
}

interface ChannelDeletingCalls {
  readonly askDeleteChannel: (channel: ChannelName) => void;
  readonly cancelDeleteChannel: () => void;
  readonly deleteChannel: (channel: ChannelName) => void;
  readonly channelDeleting: () => ChannelDeleting;
}

interface ChannelDeletingOptions {
  readonly client: ChannelDeletingClient;
  readonly deleted: (channel: Channel) => void;
  readonly changed: () => void;
}

async function after(previous: Promise<void> | null, step: () => Promise<void>): Promise<void> {
  await previous;
  await step();
}

const NOT_ASKED: ChannelDeleting = { asked: null, pending: false, refusal: null };

function createChannelDeleting({ changed, client, deleted }: ChannelDeletingOptions): ChannelDeletingCalls {
  let state = NOT_ASKED;
  let queue: Promise<void> | null = null;

  function become(next: ChannelDeleting): void {
    state = next;
    changed();
  }

  async function ask(name: ChannelName): Promise<void> {
    try {
      const { channel } = await client.deleteChannel(name);
      become(NOT_ASKED);
      deleted(channel);
    } catch (error: unknown) {
      become({ ...state, pending: false, refusal: refusalOf(error) });
    }
  }

  return {
    askDeleteChannel: (channel) => {
      become({ ...NOT_ASKED, asked: channel });
    },
    cancelDeleteChannel: () => {
      become(NOT_ASKED);
    },
    channelDeleting: () => state,
    deleteChannel: (channel) => {
      become({ ...state, pending: true, refusal: null });
      queue = after(queue, async () => {
        await ask(channel);
      });
    },
  };
}

export { type ChannelDeleting, type ChannelDeletingClient, createChannelDeleting };
