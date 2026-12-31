import { Array as Arr, Effect, Layer, Option, Predicate, Record as Rec, Redacted, String as Str, Stream } from "effect";
import type { AssetKey, ByteRange } from "./asset-store.ts";
import { AssetStore, missing } from "./asset-store.ts";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { AwsV4Signer } from "aws4fetch";
import type { HttpClientResponse } from "effect/http";
import { StorageUnavailable } from "./errors.ts";
import { everyObject } from "./asset-store-s3-list.ts";

interface S3Bucket {
  readonly bucket: string;
  readonly endpoint: string;
  readonly region: string;
  readonly accessKey: string;
  readonly secret: Redacted.Redacted;
}

type Method = "GET" | "PUT" | "DELETE";

type Response = HttpClientResponse.HttpClientResponse;

interface Sending {
  readonly method: Method;
  readonly url: string;
  readonly body: Option.Option<Uint8Array>;
  readonly headers?: Readonly<Record<string, string>>;
}

const OK = 200;
const PARTIAL_CONTENT = 206;
const NOT_FOUND = 404;
const LAST_SUCCESS = 299;
const ONE_AT_A_TIME = { concurrency: 1, discard: true } as const;
const TRAILING_SLASHES = /\/+$/u;

function unreachable({ message }: { readonly message: string }): StorageUnavailable {
  return StorageUnavailable.make({ message: `The asset store's S3 bucket could not be reached: ${message}` });
}

function refusedBy(asked: string, status: number): StorageUnavailable {
  return StorageUnavailable.make({
    message: `The asset store's S3 bucket answered ${String(status)} to ${asked}.`,
  });
}

function succeeded(response: Response): boolean {
  return response.status >= OK && response.status <= LAST_SUCCESS;
}

function bucketUrl({ bucket, endpoint }: S3Bucket): string {
  return `${Str.replace(TRAILING_SLASHES, "")(endpoint)}/${encodeURIComponent(bucket)}`;
}

function objectUrl(settings: S3Bucket, id: AssetKey): string {
  return `${bucketUrl(settings)}/${encodeURIComponent(id)}`;
}

function listUrl(settings: S3Bucket, query: Readonly<Record<string, string>>): string {
  const pairs = Arr.map(
    Rec.toEntries(query),
    ([name, value]: readonly [string, string]) => `${name}=${encodeURIComponent(value)}`,
  );
  return `${bucketUrl(settings)}?${Arr.join(pairs, "&")}`;
}

function signed(
  settings: S3Bucket,
  { headers: sent = {}, method, url: sentTo }: Sending,
): Effect.Effect<HttpClientRequest.HttpClientRequest> {
  const signer = new AwsV4Signer({
    accessKeyId: settings.accessKey,
    headers: sent,
    method,
    region: settings.region,
    secretAccessKey: Redacted.value(settings.secret),
    service: "s3",
    url: sentTo,
  });
  return Effect.gen(function* signRequest() {
    const { headers, url } = yield* Effect.promise(() => signer.sign());
    return HttpClientRequest.make(method)(url).pipe(HttpClientRequest.setHeaders(Rec.fromEntries([...headers])));
  });
}

function withBody(body: Option.Option<Uint8Array>) {
  return (request: HttpClientRequest.HttpClientRequest): HttpClientRequest.HttpClientRequest =>
    Option.match(body, {
      onNone: () => request,
      onSome: (bytes) => HttpClientRequest.bodyUint8Array(request, bytes, "application/octet-stream"),
    });
}

function expectSuccess(method: Method, id: AssetKey) {
  return (response: Response): Effect.Effect<void, StorageUnavailable> => {
    if (succeeded(response)) {
      return Effect.void;
    }
    return Effect.fail(refusedBy(`${method} for asset ${id}`, response.status));
  };
}

function rangeHeader(range: ByteRange | undefined): Readonly<Record<string, string>> {
  return Option.match(Option.fromUndefinedOr(range), {
    onNone: () => ({}),
    onSome: ({ first, last }) => ({ range: `bytes=${String(first)}-${String(last)}` }),
  });
}

function answersRange(response: Response, range: ByteRange | undefined): boolean {
  return Predicate.isUndefined(range) || response.status === PARTIAL_CONTENT;
}

function bodyOf(id: AssetKey, range: ByteRange | undefined) {
  return (response: Response): Stream.Stream<Uint8Array, StorageUnavailable> => {
    if (response.status === NOT_FOUND) {
      return Stream.fail(missing(id));
    }
    if (!succeeded(response) || !answersRange(response, range)) {
      return Stream.fail(refusedBy(`GET for asset ${id}`, response.status));
    }
    return Stream.mapError(response.stream, unreachable);
  };
}

function listingOf(response: Response): Effect.Effect<string, StorageUnavailable> {
  if (!succeeded(response)) {
    return Effect.fail(refusedBy("a request to list its objects", response.status));
  }
  return Effect.mapError(response.text, unreachable);
}

const neverRedirected = FetchHttpClient.layer.pipe(
  Layer.provide(Layer.succeed(FetchHttpClient.RequestInit, { redirect: "manual" })),
);

function openS3Assets(settings: S3Bucket): Effect.Effect<AssetStore["Service"], never, HttpClient.HttpClient> {
  return Effect.gen(function* openBucket() {
    const client = yield* HttpClient.HttpClient;
    function send(sending: Sending): Effect.Effect<Response, StorageUnavailable> {
      return signed(settings, sending).pipe(
        Effect.map(withBody(sending.body)),
        Effect.flatMap((request) => Effect.mapError(client.execute(request), unreachable)),
      );
    }
    const none = Option.none<Uint8Array>();
    function sendAsset(method: Method, id: AssetKey, body = none): Effect.Effect<Response, StorageUnavailable> {
      return send({ body, method, url: objectUrl(settings, id) });
    }
    function listed(query: Readonly<Record<string, string>>): Effect.Effect<string, StorageUnavailable> {
      return Effect.flatMap(send({ body: none, method: "GET", url: listUrl(settings, query) }), listingOf);
    }
    return AssetStore.of({
      list: everyObject(listed),
      put: (id, bytes) => Effect.flatMap(sendAsset("PUT", id, Option.some(bytes)), expectSuccess("PUT", id)),
      read: (id, range) => {
        const asked = { body: none, headers: rangeHeader(range), method: "GET", url: objectUrl(settings, id) } as const;
        return Stream.unwrap(Effect.map(send(asked), bodyOf(id, range)));
      },
      remove: (ids) =>
        Effect.forEach(
          ids,
          (id) => Effect.flatMap(sendAsset("DELETE", id), expectSuccess("DELETE", id)),
          ONE_AT_A_TIME,
        ),
    });
  });
}

function s3AssetStore(settings: S3Bucket): Layer.Layer<AssetStore> {
  return Layer.effect(AssetStore, openS3Assets(settings)).pipe(Layer.provide(neverRedirected));
}

export { s3AssetStore };
export type { S3Bucket };
