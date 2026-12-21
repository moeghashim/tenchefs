import { Array as Arr, Effect, FiberSet, Schema } from "effect";
import { createConnection, createServer } from "node:net";
import type { Scope } from "effect";

interface LocalSocketFailure {
  readonly message: string;
}

interface Answering<Request, Answer> {
  readonly afterwards: Effect.Effect<void>;
  readonly answer: (request: Request) => Effect.Effect<Answer>;
  readonly answers: Schema.ConstraintCodec<Answer, unknown>;
  readonly path: string;
  readonly requests: Schema.ConstraintCodec<Request, unknown>;
}

interface Asking<Request, Answer> {
  readonly answers: Schema.ConstraintCodec<Answer, unknown>;
  readonly path: string;
  readonly request: Request;
  readonly requests: Schema.ConstraintCodec<Request, unknown>;
}

interface Connection {
  readonly destroy: () => unknown;
  readonly end: (text: string) => unknown;
  readonly setEncoding: (encoding: "utf8") => unknown;
  readonly on: (event: "data", listener: (chunk: unknown) => void) => unknown;
  readonly once: ((event: "close" | "connect" | "end", listener: () => void) => unknown) &
    ((event: "error", listener: (problem: Readonly<Error>) => void) => unknown);
}

interface Listener {
  readonly close: (listener: () => void) => unknown;
  readonly listen: (path: string, listener: () => void) => unknown;
  readonly once: (event: "error", listener: (problem: Readonly<Error>) => void) => unknown;
}

const HALF_OPEN = { allowHalfOpen: true } as const;

function failedWith(problem: Readonly<Error>): LocalSocketFailure {
  return { message: problem.message };
}

function readUntilEnd(connection: Connection, resume: (read: Effect.Effect<string, LocalSocketFailure>) => void): void {
  const chunks: string[] = [];
  connection.setEncoding("utf8");
  connection.on("data", (chunk) => {
    chunks.push(String(chunk));
  });
  connection.once("end", () => {
    resume(Effect.succeed(Arr.join(chunks, "")));
  });
  connection.once("error", (problem) => {
    resume(Effect.fail(failedWith(problem)));
  });
}

function textUntilEnd(connection: Connection): Effect.Effect<string, LocalSocketFailure> {
  return Effect.callback<string, LocalSocketFailure>((resume) => {
    readUntilEnd(connection, resume);
  });
}

function answerOne<Request, Answer>({
  afterwards,
  answer,
  answers,
  requests,
}: Omit<Answering<Request, Answer>, "path">) {
  const decodeRequest = Schema.decodeEffect(Schema.fromJsonString(requests));
  const encodeAnswer = Schema.encodeEffect(Schema.fromJsonString(answers));
  return (connection: Connection): Effect.Effect<void> =>
    Effect.gen(function* answerConnection() {
      const text = yield* textUntilEnd(connection);
      const request = yield* decodeRequest(text);
      const answered = yield* Effect.flatMap(answer(request), encodeAnswer);
      yield* Effect.sync(() => connection.end(answered));
      yield* afterwards;
    }).pipe(Effect.ignore);
}

function listening(listener: Listener, path: string): Effect.Effect<Listener, LocalSocketFailure> {
  return Effect.callback<Listener, LocalSocketFailure>((resume) => {
    listener.once("error", (problem) => {
      resume(Effect.fail(failedWith(problem)));
    });
    listener.listen(path, () => {
      resume(Effect.succeed(listener));
    });
  });
}

function closed(listener: Listener): Effect.Effect<boolean> {
  return Effect.callback<boolean>((resume) => {
    listener.close(() => {
      resume(Effect.succeed(true));
    });
  });
}

function answerOnLocalSocket<Request, Answer>({
  path,
  ...answering
}: Answering<Request, Answer>): Effect.Effect<void, LocalSocketFailure, Scope.Scope> {
  return Effect.gen(function* listenOnLocalSocket() {
    const run = yield* FiberSet.makeRuntime();
    const handle = answerOne(answering);
    const open = new Set<Connection>();
    const server = createServer(HALF_OPEN, (connection: Connection) => {
      open.add(connection);
      connection.once("close", () => {
        open.delete(connection);
      });
      const answered = handle(connection);
      run(answered);
    });
    yield* Effect.acquireRelease(listening(server, path), (listener) =>
      Effect.andThen(
        Effect.forEach(
          Arr.fromIterable(open),
          (connection) =>
            Effect.sync(() => {
              connection.destroy();
            }),
          { concurrency: "unbounded", discard: true },
        ),
        closed(listener),
      ),
    );
  });
}

function askOnLocalSocket<Request, Answer>({
  answers,
  path,
  request,
  requests,
}: Asking<Request, Answer>): Effect.Effect<Answer, LocalSocketFailure> {
  const encodeRequest = Schema.encodeEffect(Schema.fromJsonString(requests));
  const decodeAnswer = Schema.decodeEffect(Schema.fromJsonString(answers));
  return Effect.gen(function* ask() {
    const text = yield* Effect.orDie(encodeRequest(request));
    const answered = yield* Effect.callback<string, LocalSocketFailure>((resume) => {
      const connection = createConnection({ ...HALF_OPEN, path });
      readUntilEnd(connection, resume);
      connection.once("connect", () => {
        connection.end(text);
      });
      return Effect.sync(() => connection.destroy());
    });
    return yield* Effect.mapError(decodeAnswer(answered), failedWith);
  });
}

export { answerOnLocalSocket, askOnLocalSocket };
