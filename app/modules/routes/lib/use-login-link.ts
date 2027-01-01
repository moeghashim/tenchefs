import type { LoginLinkState, Session } from "../../board/index.ts";
import { useEffect, useSyncExternalStore } from "react";
import type { IdentityName } from "../../sdk/index.ts";
import { hrefOf } from "../../paths/index.ts";

interface Opening {
  readonly session: Session;
  readonly secret: string;
}

function meOf(state: ReturnType<Session["snapshot"]>): IdentityName | null {
  if (state.status === "logged-in") {
    return state.identity.name;
  }
  return null;
}

function toInbox(): void {
  globalThis.location.replace(hrefOf({ name: "inbox", selected: null }));
}

function useRedeemed(state: LoginLinkState): void {
  useEffect(() => {
    if (state.status === "redeemed") {
      toInbox();
      if (state.switched) {
        globalThis.location.reload();
      }
    }
  }, [state]);
}

function useLoginLink({ secret, session }: Opening): LoginLinkState {
  const { loginLink } = session;
  const state = useSyncExternalStore(loginLink.subscribe, loginLink.snapshot);
  const loggedIn = useSyncExternalStore(session.subscribe, session.snapshot);
  const checking = loggedIn.status === "checking";
  const me = meOf(loggedIn);
  useEffect(
    () => (): void => {
      loginLink.leave(secret);
    },
    [loginLink, secret],
  );
  useEffect(() => {
    if (!checking) {
      loginLink.open(secret, me);
    }
  }, [checking, loginLink, me, secret]);
  useRedeemed(state);
  return state;
}

export { toInbox, useLoginLink };
