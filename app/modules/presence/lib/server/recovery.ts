import { Array as Arr, Effect } from "effect";
import type { At, BookState } from "./book.ts";
import type { RecoveryStep, RunnerRecovery } from "../../index.ts";
import type { Announce } from "./announce.ts";
import type { Book } from "./endings.ts";
import type { IdentityName } from "../../../identities/index.ts";
import { heldBy } from "./book.ts";
import { isHeldByRunner } from "./reach.ts";
import { now } from "./announce.ts";

interface RecoveryHeard {
  readonly alertDue: boolean;
  readonly held: boolean;
  readonly running: boolean;
}

interface Recovering {
  readonly announce: Announce;
  readonly book: Book;
  readonly identity: IdentityName;
}

const REFUSED = "session refused live delivery";

type FailedRun = BookState["failedRuns"] extends ReadonlyMap<IdentityName, infer Failed> ? Failed : never;

function withFailedRun({ identity, state }: At, failed: readonly FailedRun[]): BookState {
  const failedRuns = new Map(state.failedRuns);
  failedRuns.delete(identity);
  return { ...state, failedRuns: new Map([...failedRuns, ...Arr.map(failed, (run) => [identity, run] as const)]) };
}

function failedIn({ identity, state }: At): readonly FailedRun[] {
  return Arr.fromNullishOr(state.failedRuns.get(identity));
}

function heardIn(at: At): RecoveryHeard {
  const connections = [...heldBy(at).connections.values()];
  return {
    alertDue: Arr.some(failedIn(at), (failed) => failed.alertDue),
    held: isHeldByRunner(at),
    running: Arr.some(connections, ({ runner }) => runner === "waking"),
  };
}

function changed(
  { book, identity }: Recovering,
  change: (at: At) => readonly FailedRun[],
): Effect.Effect<RecoveryHeard> {
  return book.modify(identity, (state) => {
    const at = { identity, state };
    const heard = heardIn(at);
    if (!heard.held) {
      return [{ ...heard, alertDue: false }, state];
    }
    return [heard, withFailedRun(at, change(at))];
  });
}

function streakOver(recovering: Recovering): Effect.Effect<RecoveryHeard> {
  return changed(recovering, () => []);
}

function foundUnreachable(recovering: Recovering): Effect.Effect<RecoveryHeard> {
  return Effect.flatMap(now, (at) =>
    changed(recovering, (found) => {
      const alertDue = Arr.every(failedIn(found), (failed) => failed.alertDue);
      return [{ alertDue, result: { at, error: REFUSED, ok: false } }];
    }),
  );
}

function recovered(recovering: Recovering, recovery: RunnerRecovery): Effect.Effect<RecoveryHeard> {
  const { announce, identity } = recovering;
  return Effect.gen(function* alertThenClear() {
    const heard = yield* changed(recovering, (at) =>
      Arr.map(failedIn(at), (failed) => ({ ...failed, alertDue: false })),
    );
    yield* Effect.when(
      announce.alerts.raise({ agent: identity, offlineReason: "wake run failed", recovery }),
      Effect.succeed(heard.alertDue),
    );
    yield* Effect.when(streakOver(recovering), Effect.succeed(recovery !== "not recovered"));
    return heard;
  });
}

function recoveryStep({
  step,
  ...recovering
}: Recovering & { readonly step: RecoveryStep }): Effect.Effect<RecoveryHeard> {
  if (step === "unreachable") {
    return foundUnreachable(recovering);
  }
  if (step === "delivered") {
    return streakOver(recovering);
  }
  return recovered(recovering, step);
}

export { type RecoveryHeard, recoveryStep };
