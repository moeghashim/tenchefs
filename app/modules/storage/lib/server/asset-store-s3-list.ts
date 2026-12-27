import { Array as Arr, Effect, Option, String as Str, flow } from "effect";
import type { Fails } from "./errors.ts";
import type { HeldAsset } from "./asset-store.ts";
import { StorageUnavailable } from "./errors.ts";

type Query = Readonly<Record<string, string>>;

type PageAt = (query: Query) => Fails<string>;

interface Page {
  readonly held: readonly HeldAsset[];
  readonly next: Option.Option<string>;
}

const LIST_OBJECTS: Query = { "list-type": "2" };
const FIRST_PAGE: Query = {};
const LISTING = "<ListBucketResult";
const OBJECTS = /<Contents>.*?<\/Contents>/gsu;

const unescaped = flow(
  Str.replaceAll("&lt;", "<"),
  Str.replaceAll("&gt;", ">"),
  Str.replaceAll("&quot;", '"'),
  Str.replaceAll("&apos;", "'"),
  Str.replaceAll("&amp;", "&"),
);

const notAListing = StorageUnavailable.make({
  message: "The asset store's S3 bucket answered a request to list its objects with something else.",
});

function valueIn(xml: string, tag: "Key" | "NextContinuationToken" | "Size"): Option.Option<string> {
  return Str.match(new RegExp(`<${tag}>(.+?)</${tag}>`, "su"))(xml).pipe(
    Option.flatMap(([, value]: readonly string[]) => Option.fromUndefinedOr(value)),
    Option.map(unescaped),
  );
}

function objectIn(xml: string): Option.Option<HeldAsset> {
  return Option.all({ key: valueIn(xml, "Key"), size: Option.map(valueIn(xml, "Size"), Number) });
}

function pageIn(xml: string): Fails<Page> {
  if (!Str.includes(LISTING)(xml)) {
    return Effect.fail(notAListing);
  }
  const objects = Arr.map(Arr.fromIterable(Str.matchAll(OBJECTS)(xml)), ([object]: readonly string[]) =>
    String(object),
  );
  return Effect.succeed({
    held: Arr.getSomes(Arr.map(objects, objectIn)),
    next: valueIn(xml, "NextContinuationToken"),
  });
}

function pagesFrom(pageAt: PageAt, query: Query): Fails<readonly HeldAsset[]> {
  return Effect.gen(function* listPage() {
    const { held, next } = yield* Effect.flatMap(pageAt({ ...LIST_OBJECTS, ...query }), pageIn);
    if (Option.isNone(next)) {
      return held;
    }
    const rest = yield* pagesFrom(pageAt, { "continuation-token": next.value });
    return [...held, ...rest];
  });
}

function everyObject(pageAt: PageAt): Fails<readonly HeldAsset[]> {
  return pagesFrom(pageAt, FIRST_PAGE);
}

export { everyObject };
