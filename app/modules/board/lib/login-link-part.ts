import type { CookoutClient, Identity, IdentityName, Refusal } from "../../sdk/index.ts";
import { createListeners } from "./listeners.ts";
import { loginLinkNotFound } from "../../logins/index.ts";
import { refusalOf } from "../../sdk/index.ts";
import { token } from "../../identities/index.ts";

interface Asking {
  readonly status: "asking";
  readonly me: IdentityName;
  readonly person: IdentityName;
  readonly switching: boolean;
}

type LoginLinkState =
  | { readonly status: "opening" | "redeeming" | "gone" }
  | { readonly status: "redeemed"; readonly switched: boolean }
  | Asking
  | { readonly status: "own"; readonly me: IdentityName }
  | { readonly status: "refused"; readonly refusal: Refusal };

type LoginLinkClient = Pick<CookoutClient, "logout" | "redeemLoginLink" | "showLoginLink">;

interface LoginLink {
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: () => LoginLinkState;
  readonly open: (secret: string, me: IdentityName | null) => void;
  readonly switchPerson: () => void;
  readonly leave: (secret: string) => void;
}

interface LoginLinkOptions {
  readonly client: LoginLinkClient;
  readonly loggedIn: (identity: Identity) => void;
  readonly loggedOut: () => void;
}

type Put = (next: LoginLinkState) => void;

const OPENING: LoginLinkState = { status: "opening" };

function endedBy(error: unknown): LoginLinkState {
  const refusal = refusalOf(error);
  if (refusal.code === loginLinkNotFound) {
    return { status: "gone" };
  }
  return { refusal, status: "refused" };
}

async function after(previous: Promise<void>, step: () => Promise<void>): Promise<void> {
  await previous;
  await step();
}

interface Opened {
  readonly options: LoginLinkOptions;
  readonly put: Put;
  readonly secret: string;
}

async function endingWith(put: Put, step: () => Promise<void>): Promise<void> {
  try {
    await step();
  } catch (error: unknown) {
    put(endedBy(error));
  }
}

async function redeem({ options, put, secret }: Opened, switched: boolean): Promise<void> {
  const { identity } = await options.client.redeemLoginLink(token(secret));
  options.loggedIn(identity);
  put({ status: "redeemed", switched });
}

async function ask({ options, put, secret }: Opened, me: IdentityName): Promise<void> {
  const { identity } = await options.client.showLoginLink(token(secret));
  if (identity.name === me) {
    put({ me, status: "own" });
    return;
  }
  put({ me, person: identity.name, status: "asking", switching: false });
}

async function switchTo(opened: Opened): Promise<void> {
  const { options, secret } = opened;
  await options.client.showLoginLink(token(secret));
  await options.client.logout();
  options.loggedOut();
  await redeem(opened, true);
}

function secretOf(opened: Opened | null): string | null {
  if (opened === null) {
    return null;
  }
  return opened.secret;
}

interface FirstStep {
  readonly state: LoginLinkState;
  readonly step: () => Promise<void>;
}

function firstStep(opened: Opened, me: IdentityName | null): FirstStep {
  if (me === null) {
    return {
      state: { status: "redeeming" },
      step: async () => {
        await redeem(opened, false);
      },
    };
  }
  return {
    state: OPENING,
    step: async () => {
      await ask(opened, me);
    },
  };
}

interface OpenedWith extends Opened {
  readonly isOpen: (link: Opened) => boolean;
}

function openedWith({ isOpen, options, put, secret }: OpenedWith): Opened {
  const link: Opened = {
    options,
    put: (next) => {
      if (isOpen(link)) {
        put(next);
      }
    },
    secret,
  };
  return link;
}

function createLoginLink(options: LoginLinkOptions): LoginLink {
  const listeners = createListeners();
  let current = OPENING;
  let opened: Opened | null = null;
  let running: Promise<void> = Promise.resolve();
  function put(next: LoginLinkState): void {
    current = next;
    listeners.notify();
  }
  function start(link: Opened, { state, step }: FirstStep): void {
    put(state);
    running = after(running, async () => {
      await endingWith(link.put, step);
    });
  }
  return {
    leave: (secret) => {
      if (secretOf(opened) === secret) {
        opened = null;
        current = OPENING;
      }
    },
    open: (secret, me) => {
      if (secretOf(opened) === secret) {
        return;
      }
      const link = openedWith({ isOpen: (each) => opened === each, options, put, secret });
      opened = link;
      start(link, firstStep(link, me));
    },
    snapshot: () => current,
    subscribe: listeners.subscribe,
    switchPerson: () => {
      const link = opened;
      if (link !== null && current.status === "asking" && !current.switching) {
        const state = { ...current, switching: true };
        start(link, {
          state,
          step: async () => {
            await switchTo(link);
          },
        });
      }
    },
  };
}

export { type LoginLink, type LoginLinkClient, type LoginLinkState, createLoginLink };
