# Write a Webhook command handler

At the end of this guide you have a handler: a small HTTP server behind a Webhook command that checks each webhook's signature, answers at once, posts its result as a reply in the call's thread, and handles each call once however often it is delivered. The code is the example handler's, `packages/handler-example`, in TypeScript with Effect and `@ai-hero/cookout/sdk`; the steps say what any handler must do, in any language.

## What it assumes

- [Webhook commands](../learn.md#webhook-commands): what a [Webhook command](../learn.md#webhook-command), its [Webhook](../learn.md#webhook), a [Handler](../learn.md#handler) and a [Webhook command token](../learn.md#webhook-command-token) are.
- [Identities](../learn.md#identities): only an [Admin](../learn/1-start-a-board.md#admin) registers a Webhook command.
- A URL the board can reach the handler at. [The example handler's README](../../packages/handler-example/README.md) runs it locally and deploys it to Fly.

## Register the Webhook command

As an admin, register the command with the handler's webhook URL and a JSON Schema file its data must follow, and pipe the secret, shown this once, straight into the handler's secret store. On Fly:

```sh
cookout command add <name> --url <handler URL>/webhook --schema <file> --description '<what it does>' \
  | jq -r '"COOKOUT_COMMAND_SECRET=\(.secret)"' | fly secrets import --app <handler app>
```

[`cookout command add`](../reference/cli.md#cookout-command-add) prints `{ "command", "secret" }`. It also makes the command's handler identity, an agent named for the command, unless an agent of that name exists. The handler's replies post as it.

- A name a Webhook command or a Command already has, such as `schedule`, is refused with [`command_exists`](../reference/refusals.md#command_exists), and a human's name with [`handler_not_agent`](../reference/refusals.md#handler_not_agent).
- If the handler loses the secret, [`cookout command rotate`](../reference/cli.md#cookout-command-rotate)` <name>` prints a new one, once, and the old one signs no delivery from then on.

Each [`cookout command call`](../reference/cli.md#cookout-command-call) whose data follows the schema then posts the call message, such as `/<name>`, in the channel and POSTs this JSON body to the URL:

```json
{ "callId": "…", "channel": "general", "command": "<name>", "data": { "branch": "main" }, "threadId": 12, "token": "…" }
```

`threadId` is the call message's thread, and `token` the call's Webhook command token.

## Check the signature

Every webhook carries a `cookout-signature` header: the HMAC-SHA256 of the raw request body, keyed with the command's secret (its UTF-8 bytes), hex-encoded in lowercase, 64 characters with no prefix such as `sha256=`. Check it before anything else:

1. Read the raw body as text, before parsing it. Parsing and serialising it again can change the bytes.
2. Compute the HMAC of those bytes with the secret, and compare it with the header in constant time.
3. If the header is missing or doesn't match, answer `401` and do nothing else.

```ts region=packages/handler-example/app/modules/handler/server.ts#isSignedBy
function isSignedBy(
  rawBody: string,
  signature: string,
  secret: Redacted.Redacted,
): Effect.Effect<boolean, never, Mac.Mac> {
  return Effect.gen(function* checkSignature() {
    const tag = Hex.decode(signature);
    if (Result.isFailure(tag)) {
      return false;
    }
    const mac = yield* Mac.Mac;
    const key = yield* Mac.key(Mac.hmacSha256, utf8.encode(Redacted.value(secret)));
    return yield* mac.verify(key, tag.success, utf8.encode(rawBody));
  }).pipe(Effect.orDie);
}
```

`mac.verify` compares in constant time. A signed body that isn't a Webhook command call gets `400`.

## Post the result with the Webhook command token

Answer `202` at once, then do the work and post the result as a reply in the call's thread, with the call's `token`:

```ts region=packages/handler-example/app/modules/handler/server.ts#postResult
function postResult(cookoutUrl: string, call: WebhookCommandCall): Effect.Effect<void> {
  const cookout = createCookoutClient({ token: call.token, url: cookoutUrl });
  const reply = {
    channel: call.channel,
    data: { received: call.data },
    replyTo: call.threadId,
    text: `/${call.command} is done.`,
  };
  return Effect.tryPromise({ catch: refusalOf, try: () => cookout.createMessage(reply) }).pipe(
    Effect.matchEffect({
      onFailure: ({ code, message }) =>
        Effect.logWarning(`The result reply for call ${call.callId} could not be posted: ${code}: ${message}`),
      onSuccess: () => Effect.void,
    }),
  );
}
```

`data` holds the structured result, and `text` is for people. The Webhook command token posts as the command's handler identity, only replies in that call's thread, for 24 hours after the call. A reply the board refuses has a `code` and a `message` ([`refusalOf`](../reference/sdk.md#refusalof)); the example logs them.

## Drop repeated calls

The board counts a delivery as failed when the handler answers anything but `2xx`, or doesn't answer within [`COOKOUT_WEBHOOK_TIMEOUT_SECONDS`](../reference/settings.md#cookout_webhook_timeout_seconds). It retries it with the same `callId`, waiting longer each time ([`COOKOUT_WEBHOOK_RETRY_DELAY_SECONDS`](../reference/settings.md#cookout_webhook_retry_delay_seconds), [`COOKOUT_WEBHOOK_RETRY_FACTOR`](../reference/settings.md#cookout_webhook_retry_factor)). After 5 retries it gives up and the handler identity replies in the thread, "The delivery of /<name> to its handler failed after 5 retries."

So a handler can get one call more than once: remember the `callId`s it has handled, answer a repeat `202`, and do nothing more.

```ts region=packages/handler-example/app/modules/handler/server.ts#decide
function decide(call: WebhookCommandCall): (seen: Seen) => readonly [Decision, Seen] {
  return (seen) => {
    if (seen.get(call.callId) === "handled") {
      return ["repeat", seen];
    }
    if (!seen.has(call.callId) && isFailFirst(call.data)) {
      return ["fail", new Map([...seen, [call.callId, "failed"]])];
    }
    return ["handle", new Map([...seen, [call.callId, "handled"]])];
  };
}
```

A call whose data has `"failFirst": true` gets `503` on its first delivery, so the board retries it; the example's tests use it to see a retry.

## The complete handler

`packages/handler-example/app/modules/handler/server.ts`, which `app/main.ts` serves with the secret from `COOKOUT_COMMAND_SECRET` and the board from [`COOKOUT_URL`](../reference/settings.md#cookout_url):

```ts region=packages/handler-example/app/modules/handler/server.ts
/**
 * The example handler's HTTP server. `GET /health` answers 200. `POST
 * /webhook` takes a Webhook command call from the cookout: one whose
 * `cookout-signature` header is not the hex HMAC-SHA256 of the raw
 * body, keyed with the Webhook command's secret, gets 401 and goes no further; a
 * signed body that is not a Webhook command call gets 400. A signed Webhook command call is
 * answered 202 at once, and then the handler posts its result reply in the
 * call's thread with the call's Webhook command token, through the SDK; a reply the
 * cookout refuses is logged as a warning with the refusal's code and message. A body over 2 MiB gets 413 before it is read
 * whole or its signature checked: twice the cookout's own 1 MiB cap on a call, so a delivery always fits. A call
 * whose data has `failFirst: true` gets 503 on its first delivery, so the
 * cookout retries it with the same `callId`; a `callId` already handled is
 * answered 202 again and not handled twice. Each signed Webhook command call and its
 * status are handed to `onCall`. Anything else gets 404.
 */
import { ByteSize, Effect, FiberSet, Layer, Option, Redacted, Ref, Result, Schema } from "effect";
import {
  HttpIncomingMessage,
  HttpServer,
  HttpServerRequest,
  HttpServerRespondable,
  HttpServerResponse,
} from "effect/http";
import { Mac, SecureRandom } from "effect/crypto";
import { createCookoutClient, refusalOf } from "@ai-hero/cookout/sdk";
import { Hex } from "effect/encoding";
import { NodeHttpServer } from "@effect/platform-node";
import type { ServeError } from "effect/http/HttpServerError";
import type { WebhookCommandCall } from "./lib/server/call.ts";
import { WebhookCommandCallSchema } from "./lib/server/call.ts";
import { createServer } from "node:http";

interface Listen {
  readonly host: string;
  readonly port: number;
}

interface Handling {
  readonly cookoutUrl: string;
  readonly onCall: (call: WebhookCommandCall, status: number) => Effect.Effect<void>;
  readonly secret: Redacted.Redacted;
}

type Decision = "fail" | "handle" | "repeat";

type Seen = ReadonlyMap<string, "failed" | "handled">;

type Receive = (call: WebhookCommandCall) => Effect.Effect<number>;

type Answer = Effect.Effect<
  HttpServerResponse.HttpServerResponse,
  never,
  HttpServerRequest.HttpServerRequest | Mac.Mac
>;

const OK = 200;
const ACCEPTED = 202;
const BAD_REQUEST = 400;
const UNAUTHORIZED = 401;
const NOT_FOUND = 404;
const UNAVAILABLE = 503;
const SIGNATURE_HEADER = "cookout-signature";
const TWO_MEBIBYTES = 2_097_152;
const maxBodySize = ByteSize.bytes(TWO_MEBIBYTES);
const utf8 = new TextEncoder();
const webhookCommandCallIn = Schema.decodeUnknownOption(Schema.fromJsonString(WebhookCommandCallSchema));
const isFailFirst = Schema.is(Schema.Struct({ failFirst: Schema.Literal(true) }));
const macLayer = Mac.layerWebCrypto.pipe(Layer.provide(SecureRandom.layerWebCrypto));

function isSignedBy(
  rawBody: string,
  signature: string,
  secret: Redacted.Redacted,
): Effect.Effect<boolean, never, Mac.Mac> {
  return Effect.gen(function* checkSignature() {
    const tag = Hex.decode(signature);
    if (Result.isFailure(tag)) {
      return false;
    }
    const mac = yield* Mac.Mac;
    const key = yield* Mac.key(Mac.hmacSha256, utf8.encode(Redacted.value(secret)));
    return yield* mac.verify(key, tag.success, utf8.encode(rawBody));
  }).pipe(Effect.orDie);
}

function status(code: number): HttpServerResponse.HttpServerResponse {
  return HttpServerResponse.empty({ status: code });
}

function decide(call: WebhookCommandCall): (seen: Seen) => readonly [Decision, Seen] {
  return (seen) => {
    if (seen.get(call.callId) === "handled") {
      return ["repeat", seen];
    }
    if (!seen.has(call.callId) && isFailFirst(call.data)) {
      return ["fail", new Map([...seen, [call.callId, "failed"]])];
    }
    return ["handle", new Map([...seen, [call.callId, "handled"]])];
  };
}

function postResult(cookoutUrl: string, call: WebhookCommandCall): Effect.Effect<void> {
  const cookout = createCookoutClient({ token: call.token, url: cookoutUrl });
  const reply = {
    channel: call.channel,
    data: { received: call.data },
    replyTo: call.threadId,
    text: `/${call.command} is done.`,
  };
  return Effect.tryPromise({ catch: refusalOf, try: () => cookout.createMessage(reply) }).pipe(
    Effect.matchEffect({
      onFailure: ({ code, message }) =>
        Effect.logWarning(`The result reply for call ${call.callId} could not be posted: ${code}: ${message}`),
      onSuccess: () => Effect.void,
    }),
  );
}

function webhook(options: Handling, receive: Receive): Answer {
  return Effect.gen(function* receiveWebhook() {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const rawBody = yield* request.text;
    const signed = yield* isSignedBy(rawBody, request.headers[SIGNATURE_HEADER] ?? "", options.secret);
    if (!signed) {
      return status(UNAUTHORIZED);
    }
    const call = webhookCommandCallIn(rawBody);
    if (Option.isNone(call)) {
      return status(BAD_REQUEST);
    }
    const answered = yield* receive(call.value);
    return status(answered);
  }).pipe(
    Effect.catchTag("HttpServerError", HttpServerRespondable.toResponse),
    Effect.provideService(HttpIncomingMessage.MaxBodySize, maxBodySize),
  );
}

function answer(options: Handling, receive: Receive): Answer {
  return Effect.gen(function* route() {
    const request = yield* HttpServerRequest.HttpServerRequest;
    if (request.method === "GET" && request.url === "/health") {
      return status(OK);
    }
    if (request.method === "POST" && request.url === "/webhook") {
      return yield* webhook(options, receive);
    }
    return status(NOT_FOUND);
  });
}

/**
 * A Node HTTP server listening on `listen.host` and `listen.port` (0 for a
 * free port) until the Layer's scope closes. It answers 503 until
 * `serveHandler` serves on it, and between two of those; read the port it
 * bound back with `handlerUrl`.
 * @param listen Where to listen.
 * @returns The listening server.
 */
export function handlerListener(listen: Listen): Layer.Layer<HttpServer.HttpServer, ServeError> {
  return NodeHttpServer.layer(createServer, { disablePreemptiveShutdown: true, host: listen.host, port: listen.port });
}

/**
 * The handler served on an `HttpServer` already listening, such as a
 * `handlerListener`, until the Layer's scope closes, which stops any result
 * reply still being posted.
 * @param options The Webhook command's secret, where the cookout is, and who to tell of each call.
 * @returns A Layer serving the handler on the provided server.
 */
export function serveHandler(options: Handling): Layer.Layer<never, never, HttpServer.HttpServer> {
  return Layer.unwrap(
    Effect.gen(function* startHandling() {
      const replies = yield* FiberSet.make();
      const seen = yield* Ref.make<Seen>(new Map());
      function receive(call: WebhookCommandCall): Effect.Effect<number> {
        return Effect.gen(function* receiveCall() {
          const decision = yield* Ref.modify(seen, decide(call));
          if (decision === "fail") {
            yield* options.onCall(call, UNAVAILABLE);
            return UNAVAILABLE;
          }
          if (decision === "handle") {
            yield* FiberSet.run(replies, postResult(options.cookoutUrl, call));
          }
          yield* options.onCall(call, ACCEPTED);
          return ACCEPTED;
        });
      }
      return HttpServer.serve(answer(options, receive));
    }),
  ).pipe(Layer.provide(macLayer));
}

/** The base URL a running `handlerListener` answers on, such as `http://127.0.0.1:54321`. */
export const handlerUrl: Effect.Effect<string, never, HttpServer.HttpServer> = Effect.map(
  HttpServer.HttpServer,
  (server) => HttpServer.formatAddress(server.address),
);
```

## The complete result

An admin's [`cookout command add`](../reference/cli.md#cookout-command-add) points the Webhook command at your handler. Each call is signed and checked, answered `202` at once, handled once, and its result arrives as a reply in the call's thread, which reaches the caller's inbox. "Deliver a call to the example handler" in [docs/verification.md](../verification.md#deliver-a-call-to-the-example-handler) runs one end to end.
