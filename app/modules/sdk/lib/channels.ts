import type { AssetStoreCalls, ChannelCalls, SectionCalls } from "../../channels/client.ts";
import {
  channelPath,
  channelRestorePath,
  channelSectionPath,
  channelsPath,
  sectionPath,
  sectionsPath,
} from "../../channels/index.ts";
import { getJson, send } from "./request.ts";
import {
  isChannelResponse,
  isListChannelsResponse,
  isListRolesResponse,
  isRoleResponse,
  isSectionsResponse,
} from "./generated/validators.js";
import { roleMemberPath, roleMembersPath, rolePath, rolesPath } from "../../roles/index.ts";
import type { ClientConnection } from "./request.ts";
import type { RoleCalls } from "../../roles/index.ts";
import type { ScheduledMessageCalls } from "../../scheduled-messages/client.ts";
import { assetStoreCalls } from "./asset-store.ts";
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

function sectionCalls(server: ClientConnection): SectionCalls {
  return {
    changeSection: async (id, body) => {
      const changed = await send(server, {
        body,
        isExpected: isSectionsResponse,
        method: "PATCH",
        params: { id: String(id) },
        path: sectionPath,
      });
      return changed;
    },
    createSection: async (body) => {
      const created = await send(server, { body, isExpected: isSectionsResponse, method: "POST", path: sectionsPath });
      return created;
    },
    deleteSection: async (id) => {
      const deleted = await send(server, {
        isExpected: isSectionsResponse,
        method: "DELETE",
        params: { id: String(id) },
        path: sectionPath,
      });
      return deleted;
    },
    listSections: async () => {
      const listed = await getJson(server, sectionsPath, isSectionsResponse);
      return listed;
    },
    placeChannel: async (name, section) => {
      const placed = await send(server, {
        body: { section },
        isExpected: isSectionsResponse,
        method: "PUT",
        params: { name },
        path: channelSectionPath,
      });
      return placed;
    },
  };
}

type ChannelGroups = AssetStoreCalls & ChannelCalls & ScheduledMessageCalls & SectionCalls;

function channelCalls(server: ClientConnection): ChannelGroups {
  return {
    ...sectionCalls(server),
    ...assetStoreCalls(server),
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

type RoleChangeCalls = Pick<RoleCalls, "addRoleMember" | "deleteRole" | "removeRoleMember" | "renameRole">;

function roleChangeCalls(server: ClientConnection): RoleChangeCalls {
  return {
    addRoleMember: async (name, identity) => {
      const added = await send(server, {
        body: { identity },
        isExpected: isRoleResponse,
        method: "POST",
        params: { name },
        path: roleMembersPath,
      });
      return added;
    },
    deleteRole: async (name) => {
      const deleted = await send(server, {
        isExpected: isRoleResponse,
        method: "DELETE",
        params: { name },
        path: rolePath,
      });
      return deleted;
    },
    removeRoleMember: async (name, identity) => {
      const removed = await send(server, {
        isExpected: isRoleResponse,
        method: "DELETE",
        params: { identity, name },
        path: roleMemberPath,
      });
      return removed;
    },
    renameRole: async (name, body) => {
      const renamed = await send(server, {
        body,
        isExpected: isRoleResponse,
        method: "PATCH",
        params: { name },
        path: rolePath,
      });
      return renamed;
    },
  };
}

function roleCalls(server: ClientConnection): RoleCalls {
  return {
    ...roleChangeCalls(server),
    createRole: async (body) => {
      const created = await send(server, { body, isExpected: isRoleResponse, method: "POST", path: rolesPath });
      return created;
    },
    getRole: async (name) => {
      const found = await send(server, { isExpected: isRoleResponse, method: "GET", params: { name }, path: rolePath });
      return found;
    },
    listRoles: async () => {
      const listed = await getJson(server, rolesPath, isListRolesResponse);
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
export { languageCalls } from "./language.ts";
export type {
  AssetStoreAttachment,
  AssetStoreAvatar,
  AssetStoreChannelUsage,
  AssetStoreCheckResponse,
  AssetStoreObject,
  AssetStoreTotal,
  AssetStoreUsageResponse,
} from "../../asset-store/index.ts";
export { roleCalls };
export type {
  AddRoleMemberRequest,
  CreateRoleRequest,
  ListRolesResponse,
  RenameRoleRequest,
  Role,
  RoleName,
  RoleResponse,
} from "../../roles/index.ts";
