import type {
  AgentJoinRequestsEvent,
  ConnectedEvent,
  CookoutEvent,
  DeactivatedQuietAgentEvent,
  DeactivationOfferEvent,
  EventStream,
  InboxItemEvent,
  NudgeEvent,
} from "../../../sdk/index.ts";
import { Array as Arr, Effect, Stream } from "effect";
import type { CallFailure } from "./adapters/sdk.ts";
import type { Scope } from "effect";
import { toFailure } from "./adapters/sdk.ts";

type WatchedEvent =
  | InboxItemEvent
  | NudgeEvent
  | DeactivationOfferEvent
  | DeactivatedQuietAgentEvent
  | AgentJoinRequestsEvent;

type Heard = CookoutEvent | ConnectedEvent;

const streamEnded: CallFailure = { code: "cli_error", message: "The server ended the stream." };

function isWatched(event: Heard): event is WatchedEvent {
  if (event.type === "deactivation-offer") {
    return !event.deactivationOffer.cleared;
  }
  if (event.type === "deactivated-quiet-agent") {
    return !event.deactivatedQuietAgent.read;
  }
  if (event.type === "agent-join-requests") {
    return Arr.isReadonlyArrayNonEmpty(event.agentJoinRequests);
  }
  return event.type === "inbox-item" || event.type === "nudge";
}

interface Hearing {
  readonly allChannels: boolean;
  readonly end: (failure: CallFailure) => Effect.Effect<boolean>;
  readonly events: EventStream;
  readonly offer: (heard: readonly Heard[]) => Effect.Effect<boolean>;
  readonly signals: Stream.Stream<readonly Heard[], CallFailure>;
}

function inOrder({
  end,
  events,
  offer,
  signals,
}: Hearing): Effect.Effect<Stream.Stream<readonly Heard[], CallFailure>, never, Scope.Scope> {
  const each = Stream.fromAsyncIterable(events, toFailure).pipe(Stream.runForEach((event) => offer([event])));
  const pumped = Effect.matchEffect(each, { onFailure: end, onSuccess: () => end(streamEnded) });
  return Effect.as(Effect.forkScoped(pumped), signals);
}

function heardOn(hearing: Hearing): Effect.Effect<Stream.Stream<readonly Heard[], CallFailure>, never, Scope.Scope> {
  if (hearing.allChannels) {
    return inOrder(hearing);
  }
  const items = Stream.fromAsyncIterable(hearing.events, toFailure).pipe(Stream.filter(isWatched), Stream.map(Arr.of));
  const untilEnded = Stream.concat(items, Stream.fail(streamEnded));
  return Effect.succeed(Stream.merge(untilEnded, hearing.signals, { haltStrategy: "left" }));
}

export { type Heard, type WatchedEvent, heardOn, isWatched };
