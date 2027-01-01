import type { Refusal } from "../../sdk/index.ts";
import { refusalOf } from "../../sdk/index.ts";

type LoginLinkState =
  | { readonly status: "none" | "sending" }
  | { readonly status: "shown"; readonly link: string; readonly expiresAt: string }
  | (Refusal & { readonly status: "failed" });

interface MadeLink {
  readonly link: string;
  readonly expiresAt: string;
}

interface LoginLinkCalls {
  readonly sendLoginLink: () => void;
  readonly copyLoginLink: () => void;
  readonly forgetLoginLink: () => void;
  readonly showLoginLink: (made: MadeLink) => void;
}

interface LoginLinkCallsOptions {
  readonly held: () => LoginLinkState;
  readonly put: (next: LoginLinkState) => void;
  readonly send: () => Promise<MadeLink>;
}

const NO_LINK: LoginLinkState = { status: "none" };

async function copyAfter(previous: Promise<void>, text: string | null): Promise<void> {
  await previous;
  if (text !== null) {
    await globalThis.navigator.clipboard.writeText(text);
  }
}

function linkOf(state: LoginLinkState): string | null {
  return (state.status === "shown" && state.link) || null;
}

function shownLink({ expiresAt, link }: MadeLink): LoginLinkState {
  return { expiresAt, link, status: "shown" };
}

async function sentAfter(previous: Promise<void>, { put, send }: LoginLinkCallsOptions): Promise<void> {
  await previous;
  put({ status: "sending" });
  try {
    put(shownLink(await send()));
  } catch (error: unknown) {
    put({ ...refusalOf(error), status: "failed" });
  }
}

function loginLinkCalls(options: LoginLinkCallsOptions): LoginLinkCalls {
  const { held, put } = options;
  let copying = Promise.resolve();
  let sending = Promise.resolve();
  return {
    copyLoginLink: () => {
      copying = copyAfter(copying, linkOf(held()));
    },
    forgetLoginLink: () => {
      put(NO_LINK);
    },
    sendLoginLink: () => {
      if (held().status !== "sending") {
        sending = sentAfter(sending, options);
      }
    },
    showLoginLink: (made) => {
      put(shownLink(made));
    },
  };
}

export { type LoginLinkCalls, type LoginLinkState, NO_LINK, loginLinkCalls };
