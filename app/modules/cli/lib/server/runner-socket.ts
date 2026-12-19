import { Array as Arr, Deferred, Effect, FileSystem, Option, Order, Path, Ref, Schema } from "effect";
import { answerOnLocalSocket, askOnLocalSocket } from "../../../http/server.ts";
import { printErrorLine, printLine, stillJson } from "./output.ts";
import type { CallFailure } from "./adapters/call-failure.ts";
import type { MessageId } from "../../../sdk/index.ts";
import type { RunnerLog } from "./runner-log.ts";
import type { Scope } from "effect";
import { stateFolderPath } from "./state-folder.ts";

const RUNNER_SOCKET = "runner.sock";

const EndingSchema = Schema.Literals(["exit", "restart"]);

type Ending = typeof EndingSchema.Type;

const StopSchema = Schema.Struct({
  after: Schema.Union([EndingSchema, Schema.Literal("hold")]),
  now: Schema.Boolean,
});

type Stop = typeof StopSchema.Type;

const RequestSchema = Schema.Union([
  Schema.Struct({ stop: StopSchema }),
  Schema.Struct({ agent: Schema.optionalKey(Schema.String) }),
]);

type Request = typeof RequestSchema.Type;

const RedeliveredSchema = Schema.Struct({ agent: Schema.String, redelivered: Schema.Int });

type Redelivered = typeof RedeliveredSchema.Type;

const RunSchema = Schema.Struct({ agent: Schema.String, messages: Schema.Array(Schema.Int) });

type Run = typeof RunSchema.Type;

const StoppedSchema = Schema.Struct({ now: Schema.Boolean, runs: Schema.Array(RunSchema) });

const RefusalSchema = Schema.Struct({ code: Schema.Literal("not_registered"), message: Schema.String });

type Refusal = typeof RefusalSchema.Type;

const RedeliverAnswerSchema = Schema.Union([
  Schema.Struct({ redelivered: Schema.Array(RedeliveredSchema) }),
  Schema.Struct({ error: RefusalSchema }),
]);

const StopAnswerSchema = Schema.Struct({ stopped: StoppedSchema });

const AnswerSchema = Schema.Union([RedeliverAnswerSchema, StopAnswerSchema]);

type Answer = typeof AnswerSchema.Type;

interface WokenAgent {
  readonly agent: string;
  readonly drain: Effect.Effect<void>;
  readonly inRun: Effect.Effect<readonly MessageId[]>;
  readonly redeliver: Effect.Effect<number>;
}

interface RunnerSocket {
  readonly add: (woken: WokenAgent) => Effect.Effect<void, never, Scope.Scope>;
  readonly ended: Effect.Effect<Ending>;
}

interface Stopping {
  readonly after: Stop["after"];
  readonly runs: readonly Run[];
}

interface Asked {
  readonly agents: Effect.Effect<readonly WokenAgent[]>;
  readonly end: (ending: Ending) => Effect.Effect<void>;
  readonly log: RunnerLog;
  readonly stopping: Effect.Effect<Option.Option<Stopping>>;
  readonly stopAsked: (stopping: Stopping) => Effect.Effect<void>;
}

const byAgent = Order.mapInput(Order.String, ({ agent }: { readonly agent: string }) => agent);

function notWaking(agent: string): Refusal {
  return {
    code: "not_registered",
    message: `The running runner isn't waking ${agent}. \`cookout runner status\` lists the agents it wakes.`,
  };
}

const runnerNotRunning: CallFailure = {
  code: "runner_not_running",
  message:
    "No runner is running for this COOKOUT_STATE_DIR. Start it with `cookout runner start`, or `cookout runner " +
    "install` to start it at boot: a runner that starts gives every agent's unread mentions a wake run.",
};

function countOf({ agent, redeliver }: WokenAgent): Effect.Effect<Redelivered> {
  return Effect.map(redeliver, (redelivered) => ({ agent, redelivered }));
}

function chosenFrom(all: readonly WokenAgent[], agent: Option.Option<string>): readonly WokenAgent[] {
  return Option.match(agent, {
    onNone: () => all,
    onSome: (name) => Arr.filter(all, (entry) => entry.agent === name),
  });
}

function redeliveredFor(asked: Asked, agent: Option.Option<string>): Effect.Effect<Answer> {
  return Effect.gen(function* redeliverEach() {
    const all = yield* asked.agents;
    const chosen = chosenFrom(all, agent);
    if (Option.isSome(agent) && !Arr.isReadonlyArrayNonEmpty(chosen)) {
      return { error: notWaking(agent.value) };
    }
    const counts = yield* Effect.forEach(Arr.sort(chosen, byAgent), countOf, { concurrency: 1 });
    return { redelivered: counts };
  });
}

function runOf({ agent, inRun }: WokenAgent): Effect.Effect<Run> {
  return Effect.map(inRun, (messages) => ({ agent, messages }));
}

function recorded(log: RunnerLog, runs: readonly Run[]) {
  return (stage: "requested" | "drained" | "stopped"): Effect.Effect<void> =>
    Effect.forEach(runs, ({ agent, messages }) => log.record(agent, { messages, stage, type: "runner-stop" }), {
      concurrency: 1,
      discard: true,
    });
}

function hasRun({ messages }: Run): boolean {
  return Arr.isReadonlyArrayNonEmpty(messages);
}

function sayWaitingFor(run: Run): Effect.Effect<void> {
  return printLine({ line: { ...run, type: "runner-stop-waiting" }, text: stillJson });
}

function drained(asked: Asked, all: readonly WokenAgent[], runs: readonly Run[]): Effect.Effect<void> {
  return Effect.gen(function* waitForRuns() {
    yield* Effect.forEach(Arr.filter(runs, hasRun), sayWaitingFor, { concurrency: 1, discard: true });
    yield* Effect.forEach(all, ({ drain }) => drain, { concurrency: "unbounded", discard: true });
    yield* recorded(asked.log, runs)("drained");
  });
}

function stopped(asked: Asked, { after, now }: Stop): Effect.Effect<Answer> {
  return Effect.gen(function* drainAndStop() {
    const agents = yield* asked.agents;
    const all = Arr.sort(agents, byAgent);
    const runs = yield* Effect.forEach(all, runOf, { concurrency: 1 });
    yield* recorded(asked.log, runs)("requested");
    yield* asked.stopAsked({ after, runs });
    yield* Effect.when(drained(asked, all, runs), Effect.succeed(!now));
    return { stopped: { now, runs: Arr.filter(runs, hasRun) } };
  });
}

function answerTo(asked: Asked) {
  return (request: Request): Effect.Effect<Answer> => {
    if ("stop" in request) {
      return stopped(asked, request.stop);
    }
    return redeliveredFor(asked, Option.fromUndefinedOr(request.agent));
  };
}

function endingOf({ after }: Stopping): Option.Option<Ending> {
  if (after === "hold") {
    return Option.none();
  }
  return Option.some(after);
}

function endIfAsked(asked: Asked): Effect.Effect<void> {
  return Effect.flatMap(asked.stopping, (stopping) =>
    Option.match(Option.flatMap(stopping, endingOf), { onNone: () => Effect.void, onSome: asked.end }),
  );
}

function recordStopped(asked: Asked): Effect.Effect<void> {
  return Effect.flatMap(asked.stopping, (stopping) =>
    Option.match(stopping, { onNone: () => Effect.void, onSome: ({ runs }) => recorded(asked.log, runs)("stopped") }),
  );
}

function askedOf(log: RunnerLog): Effect.Effect<Asked & RunnerSocket> {
  return Effect.gen(function* holdAsked() {
    const ended = yield* Deferred.make<Ending>();
    const held = yield* Ref.make<readonly WokenAgent[]>([]);
    const stopping = yield* Ref.make(Option.none<Stopping>());
    return {
      add: (woken) =>
        Effect.acquireRelease(
          Ref.update(held, (all) => [...all, woken]),
          () => Ref.update(held, (all) => Arr.filter(all, (other) => other !== woken)),
        ),
      agents: Ref.get(held),
      end: (ending) => Effect.asVoid(Deferred.succeed(ended, ending)),
      ended: Deferred.await(ended),
      log,
      stopAsked: (asking) => Ref.set(stopping, Option.some(asking)),
      stopping: Ref.get(stopping),
    };
  });
}

function socketIn(stateFolder: string): Effect.Effect<string, never, Path.Path> {
  return Effect.map(Path.Path, (path) => path.join(stateFolder, RUNNER_SOCKET));
}

function cantListen({ message }: { readonly message: string }): Effect.Effect<void> {
  return printErrorLine({
    error: {
      code: "cli_error",
      message: `cookout runner redeliver, stop and restart can't reach this runner: ${message}`,
    },
  });
}

interface SocketPlace {
  readonly log: RunnerLog;
  readonly stateFolder: string;
}

function runnerSocketIn({
  log,
  stateFolder,
}: SocketPlace): Effect.Effect<RunnerSocket, never, FileSystem.FileSystem | Path.Path | Scope.Scope> {
  return Effect.gen(function* listenOnRunnerSocket() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* socketIn(stateFolder);
    const asked = yield* askedOf(log);
    yield* Effect.addFinalizer(() => recordStopped(asked));
    yield* Effect.ignore(fs.remove(path, { force: true }));
    const listening = answerOnLocalSocket({
      afterwards: endIfAsked(asked),
      answer: answerTo(asked),
      answers: AnswerSchema,
      path,
      requests: RequestSchema,
    });
    yield* Effect.matchEffect(listening, { onFailure: cantListen, onSuccess: Effect.succeed });
    return { add: asked.add, ended: asked.ended };
  });
}

function askRunner<Answered>(
  request: Request,
  answers: Schema.ConstraintCodec<Answered, unknown>,
): Effect.Effect<Answered, CallFailure, Path.Path> {
  return Effect.gen(function* askRunnerOnSocket() {
    const folder = yield* Effect.flatMap(stateFolderPath, Effect.fromOption);
    const path = yield* socketIn(folder);
    return yield* askOnLocalSocket({ answers, path, request, requests: RequestSchema });
  }).pipe(Effect.mapError(() => runnerNotRunning));
}

function requestFor(agent: Option.Option<string>): Request {
  return Option.match(agent, { onNone: () => ({}), onSome: (name) => ({ agent: name }) });
}

function redeliverVia(agent: Option.Option<string>): Effect.Effect<readonly Redelivered[], CallFailure, Path.Path> {
  return Effect.gen(function* askToRedeliver() {
    const answer = yield* askRunner(requestFor(agent), RedeliverAnswerSchema);
    if ("error" in answer) {
      return yield* Effect.fail(answer.error);
    }
    return answer.redelivered;
  });
}

function stopVia(stop: Stop): Effect.Effect<Option.Option<readonly Run[]>, never, Path.Path> {
  return Effect.map(
    Effect.option(askRunner({ stop }, StopAnswerSchema)),
    Option.map((answer) => answer.stopped.runs),
  );
}

export {
  type Redelivered,
  type Run,
  type RunnerSocket,
  type Stop,
  redeliverVia,
  runnerNotRunning,
  runnerSocketIn,
  stopVia,
};
