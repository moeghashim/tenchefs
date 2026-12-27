import { Effect, Option } from "effect";
import type { InboxItem, MessageId } from "../../../sdk/index.ts";
import type { ClientWithAgentSessionState } from "./adapters/sdk.ts";
import type { WakeRunFailure } from "../../../presence/index.ts";
import { callClient } from "./adapters/sdk.ts";
import { machineName } from "./adapters/machine.ts";

interface RunFailure extends WakeRunFailure {
  readonly memoryCap: Option.Option<string>;
  readonly problem: Option.Option<string>;
}

interface Reply {
  readonly failure: RunFailure;
  readonly host: string;
  readonly undelivered: boolean;
}

function exitText(failure: RunFailure): string {
  return Option.match(failure.memoryCap, {
    onNone: () =>
      Option.match(failure.problem, {
        onNone: () => `My wake run exited ${String(failure.exitCode)}.`,
        onSome: (problem) => `My wake run failed: ${problem}`,
      }),
    onSome: (cap) => `My wake run went past its ${cap} memory cap and was stopped.`,
  });
}

function failureText({ failure, host, undelivered }: Reply): string {
  const exited = exitText(failure);
  if (!undelivered) {
    return exited;
  }
  return `${exited} This mention is undelivered: run \`cookout runner redeliver\` on ${host} once it's fixed.`;
}

interface FailedRun {
  readonly asAgent: ClientWithAgentSessionState;
  readonly failure: RunFailure;
  readonly given: readonly InboxItem[];
  readonly undelivered: ReadonlySet<MessageId>;
}

function repliedTo({ asAgent, failure, given, undelivered }: FailedRun): Effect.Effect<void> {
  return Effect.flatMap(machineName, (host) =>
    Effect.forEach(
      given,
      ({ channel, message }) =>
        Effect.ignore(
          callClient((client) =>
            client.createMessage({
              channel: channel.name,
              replyTo: message.id,
              text: failureText({ failure, host, undelivered: undelivered.has(message.id) }),
            }),
          )(asAgent),
        ),
      { concurrency: 1, discard: true },
    ),
  );
}

function saidFailed(failedRun: FailedRun): Effect.Effect<void> {
  return Effect.andThen(
    repliedTo(failedRun),
    Effect.ignore(
      callClient((client) => client.failWakeRun({ exitCode: failedRun.failure.exitCode }))(failedRun.asAgent),
    ),
  );
}

export { type RunFailure, saidFailed };
