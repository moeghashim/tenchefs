import type { InboxItem, MessageId } from "../../../sdk/index.ts";
import type { ClientWithAgentSessionState } from "./adapters/sdk.ts";
import { Effect } from "effect";
import type { WakeRunFailure } from "../../../presence/index.ts";
import { callClient } from "./adapters/sdk.ts";
import { machineName } from "./adapters/machine.ts";

interface Reply {
  readonly failure: WakeRunFailure;
  readonly host: string;
  readonly undelivered: boolean;
}

function failureText({ failure, host, undelivered }: Reply): string {
  const exited = `My wake run exited ${String(failure.exitCode)}.`;
  if (!undelivered) {
    return exited;
  }
  return `${exited} This mention is undelivered: run \`cookout runner redeliver\` on ${host} once it's fixed.`;
}

interface FailedRun {
  readonly asAgent: ClientWithAgentSessionState;
  readonly failure: WakeRunFailure;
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
    Effect.ignore(callClient((client) => client.failWakeRun(failedRun.failure))(failedRun.asAgent)),
  );
}

export { saidFailed };
