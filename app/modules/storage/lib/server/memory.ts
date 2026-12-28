import { Effect, Predicate, Ref } from "effect";
import { forgettingAll, openMemoryState } from "./memory-state.ts";
import { memoryChannelDeletes, memoryChannels, memoryRoles, memorySidebarSections } from "./channels.ts";
import { memoryIdentityLifecycle, memoryIdentitySections } from "./identity-sections.ts";
import type { MemoryBoard } from "./service.ts";
import type { Scope } from "effect";
import { memoryAgentSessionSections } from "./agent-join-requests-memory.ts";
import { memoryHealth } from "./health.ts";
import { memoryMessages } from "./messages-memory.ts";
import { memoryWebhookCommandCalls } from "./command-calls.ts";
import { memoryWebhookCommands } from "./commands.ts";

function subscribingCreator(
  create: MemoryBoard["createChannel"],
  subscribe: MemoryBoard["subscribeChannel"],
): MemoryBoard["createChannel"] {
  return (channel, creator, subscribeCreator = true) =>
    Effect.tap(create(channel, creator), (outcome) => {
      if (outcome === "name_taken" || Predicate.isUndefined(creator) || !subscribeCreator) {
        return Effect.void;
      }
      return subscribe(creator, channel.name);
    });
}

function memorySealedSecrets(): Pick<MemoryBoard, "sealSecrets"> {
  const sealed = Ref.makeUnsafe(false);
  return {
    sealSecrets: Effect.map(Ref.getAndSet(sealed, true), (already) => {
      if (already) {
        return "unchanged" as const;
      }
      return "sealed" as const;
    }),
  };
}

export const openMemoryStorage: Effect.Effect<MemoryBoard, never, Scope.Scope> = Effect.map(
  openMemoryState,
  (state) => {
    const { findDeletedChannel, forgetCreator, markDeleted, ...channels } = memoryChannels(state);
    const { findIdentity, placeHandler, removeIdentity, ...identities } = memoryIdentitySections(state);
    const { forgetMember, guardCreate, ...roles } = memoryRoles({ findIdentity, state });
    const { forgetSections, ...sections } = memorySidebarSections({ findChannel: channels.findChannel, state });
    const { dropAgentSessionsOf, revokeAgentSessionsOf, ...agentSessions } = memoryAgentSessionSections({
      findIdentity,
      state,
    });
    const { forgetIdentity, hideChannel, showChannel, ...messages } = memoryMessages({ channels, identities, state });
    const { dropWebhookCommandTokensOf, dropWebhookCommandsOf, dropDeliveries, ...commands } = memoryWebhookCommands({
      findIdentity,
      placeHandler,
      state,
    });
    return {
      ...memoryHealth(state),
      ...memorySealedSecrets(),
      ...identities,
      createIdentity: guardCreate(identities.createIdentity),
      ...roles,
      ...sections,
      ...channels,
      ...messages,
      ...agentSessions,
      ...commands,
      ...memoryWebhookCommandCalls({ ...commands, ...messages }),
      ...memoryIdentityLifecycle({
        countMessagesBy: messages.countMessagesBy,
        deactivateIdentity: identities.deactivateIdentity,
        dropAgentSessionsOf,
        dropWebhookCommandTokensOf,
        dropWebhookCommandsOf,
        forgetIdentity: forgettingAll(forgetCreator, forgetMember, forgetSections, forgetIdentity),
        removeIdentity,
        revokeAgentSessionsOf,
      }),
      createChannel: subscribingCreator(channels.createChannel, messages.subscribeChannel),
      ...memoryChannelDeletes({
        dropDeliveries,
        findChannel: channels.findChannel,
        findDeletedChannel,
        hideChannel,
        markDeleted,
        showChannel,
      }),
    };
  },
);
