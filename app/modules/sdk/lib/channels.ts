import { channelPath, channelRestorePath, channelsPath } from "../../channels/index.ts";
import { getJson, send } from "./request.ts";
import { isChannelResponse, isListChannelsResponse } from "./generated/validators.js";
import type { ChannelCalls } from "../../channels/client.ts";
import type { ClientConnection } from "./request.ts";
import type { ScheduledMessageCalls } from "../../scheduled-messages/client.ts";
import { scheduledMessageCalls } from "./scheduled-messages.ts";

type ChangeCalls = Pick<ChannelCalls, "deleteChannel" | "restoreChannel" | "updateChannel">;

function channelChangeCalls(server: ClientConnection): ChangeCalls {
  return {
    deleteChannel: async (name) => {
      const deleted = await send(server, {
        isExpected: isChannelResponse,
        method: "DELETE",
        params: { name },
        path: channelPath,
      });
      return deleted;
    },
    restoreChannel: async (name) => {
      const restored = await send(server, {
        isExpected: isChannelResponse,
        method: "POST",
        params: { name },
        path: channelRestorePath,
      });
      return restored;
    },
    updateChannel: async (name, body) => {
      const updated = await send(server, {
        body,
        isExpected: isChannelResponse,
        method: "PATCH",
        params: { name },
        path: channelPath,
      });
      return updated;
    },
  };
}

function channelCalls(server: ClientConnection): ChannelCalls & ScheduledMessageCalls {
  return {
    ...scheduledMessageCalls(server),
    ...channelChangeCalls(server),
    createChannel: async (body) => {
      const created = await send(server, { body, isExpected: isChannelResponse, method: "POST", path: channelsPath });
      return created;
    },
    getChannel: async (name) => {
      const found = await send(server, {
        isExpected: isChannelResponse,
        method: "GET",
        params: { name },
        path: channelPath,
      });
      return found;
    },
    listChannels: async () => {
      const listed = await getJson(server, channelsPath, isListChannelsResponse);
      return listed;
    },
    listSubscribedChannels: async () => {
      const listed = await send(server, {
        isExpected: isListChannelsResponse,
        method: "GET",
        path: channelsPath,
        query: { subscribed: "true" },
      });
      return listed;
    },
  };
}

export type {
  Channel,
  ChannelName,
  ChannelResponse,
  CreateChannelRequest,
  ListChannelsResponse,
  ListedChannel,
  UpdateChannelRequest,
} from "../../channels/index.ts";
export { channelCalls };
