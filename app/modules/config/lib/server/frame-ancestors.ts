import { Array as Arr, Config, Option, String as Str } from "effect";

const FRAMING_SCHEMES: readonly string[] = ["http:", "https:"];

function isExactOrigin(source: string): boolean {
  if (Str.includes("*")(source) || !URL.canParse(source)) {
    return false;
  }
  const url = new URL(source);
  return Arr.contains(FRAMING_SCHEMES, url.protocol) && url.origin === source;
}

export function frameAncestorsOf(value: string): Option.Option<readonly string[]> {
  const sources = Arr.filter(Str.split(Str.trim(value), /\s+/u), Str.isNonEmpty);
  return Option.liftPredicate(sources, (all: readonly string[]) => Arr.every(all, isExactOrigin));
}

export const frameAncestorsSetting = Config.String("COOKOUT_FRAME_ANCESTORS").pipe(Config.withDefault(""));

export const frameAncestorsRule =
  "COOKOUT_FRAME_ANCESTORS must be empty or a space-separated list of exact origins (scheme://host[:port]), such as https://hub.example.ts.net:5300, with no wildcard, path or keyword such as 'self'.";
