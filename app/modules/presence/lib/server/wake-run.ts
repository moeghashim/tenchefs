import { DateTime, Effect } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import type { RecoveryStep, WakeRunFailure, WakeRunResponse } from "../../index.ts";
import { SessionRecoverySchema, WakeRunFailureSchema, WakeRunResponseSchema } from "./wire.ts";
import { wakeRunFailurePath, wakeRunPath, wakeRunRecoveryPath } from "../../index.ts";
import { Caller } from "../../../identities/server.ts";
import type { IdentityName } from "../../../identities/index.ts";
import type { Refusal } from "../../../http/index.ts";
import type { Route } from "../../../http/server.ts";
import type { WakeRunSaid } from "./reach.ts";
import { isoTimeOf } from "../../../time/server.ts";

const NOT_FOUND = 404;

const noRunner: Refusal = {
  code: "not_found",
  message: "You hold no live connection opened by `cookout runner`, so there is no wake run to start or end.",
  status: NOT_FOUND,
};

interface Answering {
  readonly held: boolean;
  readonly running: boolean;
}

interface Hears {
  readonly recovery: (identity: IdentityName, step: RecoveryStep) => Effect.Effect<Answering>;
  readonly wakeRun: (identity: IdentityName, said: WakeRunSaid) => Effect.Effect<boolean>;
}

function errorOf({ exitCode }: WakeRunFailure): string {
  return `wake run exited ${String(exitCode)}`;
}

const failedAt = Effect.fnUntraced(function* failedRunResult(failure: WakeRunFailure) {
  const now = yield* DateTime.now;
  return { at: isoTimeOf(now), error: errorOf(failure), ok: false } as const;
});

function wakeRunRoutesOn<Needs>(presence: Effect.Effect<Hears, never, Needs>): readonly Route<Needs | Caller>[] {
  const answered = Effect.fnUntraced(function* answerWakeRun({ held, running }: Answering) {
    if (!held) {
      return yield* Effect.fail(noRunner);
    }
    const answer: WakeRunResponse = { wakeRun: running };
    return yield* HttpServerResponse.schemaJson(WakeRunResponseSchema)(answer);
  });
  const said = Effect.fnUntraced(function* sayWakeRunOfCaller(saying: WakeRunSaid) {
    const caller = yield* Caller;
    const { wakeRun } = yield* presence;
    const held = yield* wakeRun(caller.name, saying);
    return yield* answered({ held, running: saying.running });
  });
  const failed = Effect.fnUntraced(function* sayFailedWakeRun() {
    const failure = yield* HttpServerRequest.schemaBodyJson(WakeRunFailureSchema);
    const result = yield* failedAt(failure);
    return yield* said({ failed: result, running: false });
  });
  const recovering = Effect.fnUntraced(function* sayRecoveryStep() {
    const { step } = yield* HttpServerRequest.schemaBodyJson(SessionRecoverySchema);
    const caller = yield* Caller;
    const { recovery } = yield* presence;
    const heard = yield* recovery(caller.name, step);
    return yield* answered(heard);
  });
  return [
    { handle: () => said({ running: true }), method: "PUT", path: wakeRunPath },
    { handle: () => said({ running: false }), method: "DELETE", path: wakeRunPath },
    { handle: failed, method: "POST", path: wakeRunFailurePath },
    { handle: recovering, method: "POST", path: wakeRunRecoveryPath },
  ];
}

export { wakeRunRoutesOn };
