import type { Identity, IdentityName, Presence } from "../../sdk/index.ts";
import { detailOf, labelOf, warnedOf } from "./presence-words.ts";
import { identityList, presences } from "../../board/index.ts";
import type { Presences } from "../../board/index.ts";
import { isNoReply } from "../../identities/no-replies.ts";
import { isUnreachable } from "./trigger-presence.ts";
import { onTick } from "./use-time-ago.ts";
import { textOf } from "../../text/index.ts";
import { useBoardStore } from "./use-board.ts";
import { useSyncExternalStore } from "react";

interface PresenceShown {
  readonly noReply: boolean;
  readonly online: boolean;
  readonly warning: boolean;
  readonly unreachable: boolean;
  readonly label: string;
  readonly spoken: string;
}

interface Among {
  readonly presences: Presences;
  readonly identity: Identity;
}

function noReplyShown(): PresenceShown {
  const text = textOf("presence.noReply");
  return { label: text, noReply: true, online: false, spoken: text, unreachable: false, warning: false };
}

function shownOf(presence: Presence, label: string): PresenceShown {
  return {
    label,
    noReply: false,
    online: presence.online,
    spoken: label,
    unreachable: isUnreachable(presence),
    warning: warnedOf(presence),
  };
}

function usePresences(): Presences {
  const store = useBoardStore();
  return useSyncExternalStore(store.subscribeShowing("presence"), () => presences(store.snapshot()));
}

function alertsOff(identity: Identity): boolean {
  return identity.kind === "agent" && identity.offlineAlerts === false;
}

function unwarned(presence: Presence | null, off: boolean): Presence | null {
  if (presence === null || !off) {
    return presence;
  }
  const { warning: _dropped, ...rest } = presence;
  return rest;
}

function useAlertsOff(name: IdentityName): boolean {
  const store = useBoardStore();
  return useSyncExternalStore(store.subscribeShowing("identities"), () =>
    identityList(store.snapshot()).some((identity) => identity.name === name && alertsOff(identity)),
  );
}

function usePresenceOf(name: IdentityName): Presence | null {
  const off = useAlertsOff(name);
  return unwarned(usePresences().get(name) ?? null, off);
}

function shownIn(among: Among): PresenceShown | null {
  if (isNoReply(among.identity)) {
    return noReplyShown();
  }
  const presence = unwarned(among.presences.get(among.identity.name) ?? null, alertsOff(among.identity));
  if (presence === null) {
    return null;
  }
  const label = labelOf(presence);
  return shownOf(presence, label);
}

function useTicking(presence: Presence | null, text: (known: Presence) => string): string | null {
  return useSyncExternalStore(onTick, () => {
    if (presence === null) {
      return null;
    }
    return text(presence);
  });
}

function useNoReply(name: IdentityName): boolean {
  const store = useBoardStore();
  return useSyncExternalStore(store.subscribeShowing("identities"), () =>
    identityList(store.snapshot()).some((identity) => identity.name === name && isNoReply(identity)),
  );
}

function usePresence(name: IdentityName): PresenceShown | null {
  const noReply = useNoReply(name);
  const presence = usePresenceOf(name);
  const label = useTicking(presence, labelOf);
  if (noReply) {
    return noReplyShown();
  }
  if (presence === null || label === null) {
    return null;
  }
  return shownOf(presence, label);
}

function briefOf({ noReply, online, unreachable, warning }: PresenceShown): string {
  if (noReply) {
    return textOf("presence.noReply");
  }
  if (online) {
    return textOf("presence.online");
  }
  if (unreachable) {
    return textOf("presence.unreachable");
  }
  if (warning) {
    return textOf("presence.wentOffline");
  }
  return textOf("presence.offline");
}

function useAuthorPresence(name: IdentityName): PresenceShown | null {
  const presence = usePresence(name);
  if (presence === null) {
    return null;
  }
  return { ...presence, spoken: briefOf(presence) };
}

function usePresenceDetail(name: IdentityName): string | null {
  const noReply = useNoReply(name);
  const detail = useTicking(usePresenceOf(name), detailOf);
  if (noReply) {
    return textOf("presence.postsOnly");
  }
  return detail;
}

export { type PresenceShown, shownIn, useAuthorPresence, usePresence, usePresenceDetail, usePresences };
