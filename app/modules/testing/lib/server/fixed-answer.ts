import { Effect, Layer } from "effect";
import { HttpServer, HttpServerRequest, HttpServerResponse } from "effect/http";
import { nodeHttpServer, serverUrl } from "../../../http/server.ts";
import type { Scope } from "effect";

interface Answered {
  readonly headers?: Readonly<Record<string, string>>;
  readonly status?: number;
}

type FixedAnswer = Answered & ({ readonly body: unknown } | { readonly text: string });

const LISTEN = { host: "127.0.0.1", port: 0 } as const;
const OK = 200;
const NOT_FOUND: FixedAnswer = { status: 404, text: "no answer is fixed for this path" };

function responseFor(answer: FixedAnswer): HttpServerResponse.HttpServerResponse {
  const { headers = {}, status = OK } = answer;
  if ("text" in answer) {
    return HttpServerResponse.text(answer.text, { headers, status });
  }
  return HttpServerResponse.jsonUnsafe(answer.body, { headers, status });
}

function serving(
  handler: Effect.Effect<HttpServerResponse.HttpServerResponse, never, HttpServerRequest.HttpServerRequest>,
): Effect.Effect<string, never, Scope.Scope> {
  return Effect.gen(function* startFixedServer() {
    const listening = HttpServer.serve(handler).pipe(Layer.provideMerge(nodeHttpServer(LISTEN)));
    const server = yield* Layer.build(listening);
    return yield* Effect.provideContext(serverUrl, server);
  }).pipe(Effect.orDie);
}

function serverAnswering(answer: FixedAnswer): Effect.Effect<string, never, Scope.Scope> {
  return serving(Effect.succeed(responseFor(answer)));
}

function serverAnsweringPaths(
  answers: Readonly<Record<string, FixedAnswer>>,
): Effect.Effect<string, never, Scope.Scope> {
  return serving(
    Effect.map(HttpServerRequest.HttpServerRequest, ({ url }) => {
      const { pathname } = new URL(url, "http://127.0.0.1");
      return responseFor(answers[pathname] ?? NOT_FOUND);
    }),
  );
}

export { type FixedAnswer, serverAnswering, serverAnsweringPaths };
