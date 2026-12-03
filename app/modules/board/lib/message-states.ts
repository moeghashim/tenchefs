import type { Failure, PostState } from "./failure.ts";
import type { MessageId, ReadPosition } from "../../sdk/index.ts";
import type { CallState } from "./webhook-command-call.ts";

type OlderState = { readonly status: "idle" } | { readonly status: "loading" } | Failure;

type ReadState =
  | { readonly status: "none" }
  | { readonly status: "acking" }
  | { readonly status: "acked"; readonly readPosition: ReadPosition }
  | Failure;

interface PageLoaded {
  readonly status: "loaded";
  readonly ids: readonly MessageId[];
  readonly hasMore: boolean;
  readonly cursor: string | null;
  readonly older: OlderState;
  readonly read: ReadState;
  readonly call: CallState;
  readonly callData: string;
  readonly post: PostState;
  readonly expanded: ReadonlyMap<MessageId, number>;
  readonly deleted: ReadonlySet<MessageId>;
}

type PageState = { readonly status: "loading" } | Failure | PageLoaded;

interface ThreadLoaded {
  readonly status: "loaded";
  readonly parent: MessageId;
  readonly replies: readonly MessageId[];
  readonly read: ReadState;
  readonly reply: PostState;
  readonly call: CallState;
  readonly callData: string;
  readonly deleted: ReadonlySet<MessageId>;
}

type ThreadState = { readonly status: "loading" } | Failure | ThreadLoaded;

const LOADING = { status: "loading" } as const;

export { LOADING, type PageLoaded, type PageState, type ReadState, type ThreadLoaded, type ThreadState };
