import type { CallFailure, ClientWithAgentSessionState } from "./adapters/sdk.ts";
import { Effect, Option, Schema, String as Str, Stream, pipe } from "effect";
import { printLine, textLine } from "./watch-lines.ts";
import { quietly, sayWatching, source, start, whileUnavailable } from "./watch-connection.ts";
import type { Format } from "./watch-lines.ts";
import type { Heard } from "./watch-heard.ts";
import type { StopCondition } from "./watch-stages.ts";
import { callClient } from "./adapters/sdk.ts";
import { isWatched } from "./watch-heard.ts";
import { untilStopped } from "./watch-stages.ts";

const SHOWN_CHARACTERS = 120;
const toLine = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

const agentRefused: CallFailure = {
  code: "identity_kind",
  message: "cookout watch --all is for people. An agent watches its own inbox with cookout watch.",
};

const untilMentionRefused: CallFailure = {
  code: "usage",
  message: "--until-mention doesn't combine with --all: --all prints every event until stopped.",
};

function shown(text: string): string {
  return pipe(text, Str.replaceAll(/\s+/gu, " "), Str.takeLeft(SHOWN_CHARACTERS));
}

function restOf({ type, ...rest }: Heard): Effect.Effect<string> {
  return Effect.map(Effect.orDie(toLine(rest)), (data) => `${type} ${shown(data)}`);
}

function allChannelsLine(event: Heard): Effect.Effect<string> {
  if (event.type === "connected") {
    const newest = Option.match(Option.fromNullishOr(event.latestMessageId), {
      onNone: () => "no messages yet",
      onSome: (id) => `newest msg ${String(id)}`,
    });
    return Effect.succeed(`connected, ${newest}: resync what you show`);
  }
  if (event.type === "message") {
    const { author, channel, id, text } = event.message;
    return Effect.succeed(`#${channel} @${author.name}: ${shown(text)} (msg ${String(id)})`);
  }
  if (isWatched(event)) {
    return Effect.succeed(textLine(event));
  }
  return restOf(event);
}

function printEach(format: Format): (event: Heard) => Effect.Effect<void> {
  return (event) => Effect.flatMap(allChannelsLine(event), (text) => printLine({ format, json: event, text }));
}

function asPerson(opened: ClientWithAgentSessionState): Effect.Effect<void, CallFailure> {
  return Effect.flatMap(whileUnavailable(callClient((client) => client.whoami())(opened)), ({ identity }) => {
    if (identity.kind === "agent") {
      return Effect.fail(agentRefused);
    }
    return Effect.void;
  });
}

interface WatchingAll {
  readonly format: Format;
  readonly stop: StopCondition;
}

function printAllChannels({
  format,
  stop,
}: WatchingAll): (opened: ClientWithAgentSessionState) => Effect.Effect<void, CallFailure> {
  return (opened) => {
    if (stop.untilMention) {
      return Effect.fail(untilMentionRefused);
    }
    const listening = { allChannels: true, onRetry: quietly, opened, runner: false };
    const starting = { from: Option.none(), listening };
    return Effect.scoped(
      Effect.gen(function* watchAllChannels() {
        yield* asPerson(opened);
        const first = yield* start(starting);
        yield* sayWatching(opened);
        const events = source({ ...starting, first }).pipe(untilStopped(stop));
        yield* Stream.runForEach(events, printEach(format));
      }),
    );
  };
}

export { printAllChannels };
