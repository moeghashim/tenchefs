import type { Answered, DeletingClient, MessageDeleting } from "./message-deleting.ts";
import type { ChannelDeleting, ChannelDeletingClient } from "./channel-deleting.ts";
import type { ChannelName, CookoutEvent, Message, MessageId } from "../../sdk/index.ts";
import { createChannelDeleting } from "./channel-deleting.ts";
import { createMessageDeleting } from "./message-deleting.ts";

type DeletesClient = DeletingClient & ChannelDeletingClient;

interface DeleteCalls {
  readonly askDelete: (message: Message) => void;
  readonly cancelDelete: () => void;
  readonly deleteMessage: (messageId: MessageId, answered: Answered) => void;
  readonly deleting: () => MessageDeleting;
  readonly askDeleteChannel: (channel: ChannelName) => void;
  readonly cancelDeleteChannel: () => void;
  readonly deleteChannel: (channel: ChannelName) => void;
  readonly channelDeleting: () => ChannelDeleting;
}

interface DeletesOptions {
  readonly client: DeletesClient;
  readonly heard: (event: CookoutEvent) => void;
  readonly changed: () => void;
}

function createDeletes({ changed, client, heard }: DeletesOptions): DeleteCalls {
  const messages = createMessageDeleting({
    changed,
    client,
    deleted: (message) => {
      heard({ message, type: "message-deleted" });
    },
  });
  const channels = createChannelDeleting({
    changed,
    client,
    deleted: (channel) => {
      heard({ channel, type: "channel-deleted" });
    },
  });
  return { ...messages, ...channels };
}

export { type DeleteCalls, type DeletesClient, createDeletes };
