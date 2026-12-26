import { Array as Arr, DateTime, Effect, Option, Predicate, String as Str } from "effect";
import type { Attaching, Post, StoredFiles } from "../../../attachments/server.ts";
import type { Author, JsonValue, Message, MessageId, MessageResponse } from "../../index.ts";
import type { Harness, Identity } from "../../../identities/index.ts";
import type { NewMessage, ScheduledRun, Storage, StorageUnavailable } from "../../../storage/server.ts";
import type { PubSub, Scope } from "effect";
import {
  closeWithoutReplyTo,
  messageNotFound,
  replyInOtherChannel,
  seenWithoutReplyTo,
  threadDeleted,
  titleOnReply,
} from "./refusals.ts";
import { mentionsOf, unknownMentionsIn } from "./mentioning.ts";
import type { Mentions } from "./mentioning.ts";
import type { Refusal } from "./refusals.ts";
import { channelNotFound } from "../../../channels/server.ts";
import { isIdentityName } from "../../../identities/index.ts";
import { isoTimeOf } from "../../../time/server.ts";
import { refuseIfMoved } from "./thread-moved.ts";

interface PostMessage {
  readonly channel: NewMessage["channel"];
  readonly text: string;
  readonly data?: JsonValue;
  readonly replyTo?: MessageId;
  readonly close?: true;
  readonly title?: string;
  readonly harness?: Harness;
  readonly seen?: MessageId;
  readonly attachments?: Post["attachments"];
}

type Refused = "channel_not_found" | "reply_to_not_found" | "reply_in_other_channel" | "thread_deleted";

type Fails<Value> = Effect.Effect<Value, Refusal | StorageUnavailable>;

interface Hub {
  readonly appendThenPublish: <Result extends Appended>(
    append: (message: NewMessage) => Fails<Result>,
    message: NewMessage,
  ) => Fails<Result>;
  readonly subscribe: Effect.Effect<PubSub.Subscription<Message>, never, Scope.Scope>;
}

function authorOf(identity: Identity): Author {
  if (identity.kind === "human" || Predicate.isUndefined(identity.owner)) {
    return { name: identity.name };
  }
  return { name: identity.name, owner: identity.owner };
}

function withReplyTo(message: NewMessage, replyTo: MessageId | undefined): NewMessage {
  if (Predicate.isUndefined(replyTo)) {
    return message;
  }
  return { ...message, replyTo };
}

function withClose(message: NewMessage, close: true | undefined): NewMessage {
  if (Predicate.isUndefined(close)) {
    return message;
  }
  return { ...message, close };
}

function withHarness(message: NewMessage, harness: Harness | undefined): NewMessage {
  if (Predicate.isUndefined(harness)) {
    return message;
  }
  return { ...message, harness };
}

function withTitle(message: NewMessage, title: string | undefined): NewMessage {
  if (Predicate.isUndefined(title) || Str.isEmpty(title)) {
    return message;
  }
  return { ...message, title };
}

interface Composing {
  readonly author: Identity;
  readonly posting: PostMessage;
  readonly createdAt: NewMessage["createdAt"];
  readonly mentioned: Mentions;
}

function newMessage({ author, createdAt, mentioned, posting }: Composing): NewMessage {
  const { close, harness, channel, data, replyTo, text, title } = posting;
  const message = { ...mentioned, author: authorOf(author), channel, createdAt, text };
  const harnessed = withHarness(message, harness);
  const fields = withTitle(withClose(harnessed, close), title);
  if (Predicate.isUndefined(data)) {
    return withReplyTo(fields, replyTo);
  }
  return withReplyTo({ ...fields, data }, replyTo);
}

function refusalOf(status: Refused, message: PostMessage): Refusal {
  if (status === "channel_not_found") {
    return channelNotFound(message.channel);
  }
  if (status === "reply_to_not_found") {
    return messageNotFound(String(message.replyTo));
  }
  if (status === "thread_deleted") {
    return threadDeleted(message);
  }
  return replyInOtherChannel(message);
}

type Append = Storage["Service"]["appendMessage"];

type Appended = Effect.Success<ReturnType<Append>>;

interface Posting {
  readonly hub: Hub;
  readonly append: (message: NewMessage) => Fails<Appended>;
  readonly attaching: Attaching;
  readonly storage: Storage["Service"];
}

function withAttachments(message: NewMessage, { attachments }: StoredFiles): NewMessage {
  if (Arr.isReadonlyArrayNonEmpty(attachments)) {
    return { ...message, attachments };
  }
  return message;
}

function unfitRefusal({ close, replyTo, seen, title }: PostMessage): Option.Option<Refusal> {
  if (Predicate.isNotUndefined(replyTo)) {
    return Option.map(Option.fromUndefinedOr(title), () => titleOnReply);
  }
  if (Predicate.isNotUndefined(close)) {
    return Option.some(closeWithoutReplyTo);
  }
  return Option.map(Option.fromUndefinedOr(seen), () => seenWithoutReplyTo);
}

type AppendedOk = Extract<Appended, { readonly status: "appended" }>;

function appendUnmoved({ append, storage }: Posting, author: Identity, message: PostMessage) {
  return (stored: NewMessage): Fails<Appended> =>
    Effect.andThen(refuseIfMoved({ author, replyTo: message.replyTo, seen: message.seen, storage }), append(stored));
}

function appendedOr(message: PostMessage): (result: Appended) => Fails<AppendedOk> {
  return (result) => {
    if (result.status !== "appended") {
      return Effect.fail(refusalOf(result.status, message));
    }
    return Effect.succeed(result);
  };
}

function namesNoReply(storage: Storage["Service"], name: string): Fails<boolean> {
  if (!isIdentityName(name)) {
    return Effect.succeed(false);
  }
  return Effect.map(
    storage.findIdentityByName(name),
    (found) => Predicate.isNotUndefined(found) && found.kind === "agent" && found.noReply === true,
  );
}

function answerTo(storage: Storage["Service"], message: Message): Fails<MessageResponse> {
  return Effect.map(
    Effect.filter(unknownMentionsIn(message), (name) => Effect.map(namesNoReply(storage, name), (noReply) => !noReply)),
    (unknownMentions: readonly string[]) => ({ message, unknownMentions }),
  );
}

function postWith(posting: Posting): (author: Identity, message: PostMessage) => Fails<MessageResponse> {
  return (author, message) =>
    Effect.gen(function* postMessage() {
      const unfit = unfitRefusal(message);
      if (Option.isSome(unfit)) {
        return yield* Effect.fail(unfit.value);
      }
      const { attachments = [], ...rest } = message;
      const mentioned = yield* mentionsOf({
        author,
        replyTo: rest.replyTo,
        storage: posting.storage,
        text: rest.text,
      });
      const files = yield* posting.attaching.store({ attachments, text: rest.text });
      const now = yield* DateTime.now;
      const stored = withAttachments(
        newMessage({ author, createdAt: isoTimeOf(now), mentioned, posting: rest }),
        files,
      );
      const result = yield* posting.hub.appendThenPublish(appendUnmoved(posting, author, rest), stored).pipe(
        Effect.flatMap(appendedOr(rest)),
        Effect.onError(() => files.remove),
      );
      return yield* answerTo(posting.storage, result.message);
    });
}

type ScheduledRunParts = Omit<ScheduledRun, "message">;

type RunResult = Effect.Success<ReturnType<Storage["Service"]["runScheduledMessage"]>>;

const runMoved: Refusal = {
  code: "scheduled_message_not_found",
  message: "The Scheduled message changed before its run posted.",
  status: 409,
};

function isAppendResult(result: RunResult): result is Appended {
  return result.status !== "run_moved" && result.status !== "skipped";
}

function postScheduledWith({
  attaching,
  hub,
  storage,
}: Omit<Posting, "append">): (
  author: Identity,
  message: PostMessage,
  run: ScheduledRunParts,
) => Fails<MessageResponse> {
  return (author, message, run) => {
    function append(stored: NewMessage): Fails<Appended> {
      return Effect.filterOrFail(
        storage.runScheduledMessage({ ...run, message: stored }),
        isAppendResult,
        () => runMoved,
      );
    }
    return postWith({ append, attaching, hub, storage })(author, message);
  };
}

export { type Appended, type Hub, type PostMessage, type ScheduledRunParts, postScheduledWith, postWith };
