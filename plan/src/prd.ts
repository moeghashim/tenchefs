import { Array as Arr, Effect, Option, Result, Schema, String as Str, pipe } from "effect";
import { REPO, readJson } from "./github.ts";
import { Base64 } from "effect/encoding";
import type { GithubFailed } from "./github.ts";

const PRD_PATH = "docs/PRD.md";

const LAYER = /^## \d+\. Requirements of layer (?<number>\d): (?<name>.+)$/u;

const PART = /^### \d+\.\d+ (?<name>.+)$/u;

const ROW = /^\| [A-Z]+-\d+ \|/u;

const SECTION = "## ";

const CODE_CELL = 1;

const TEXT_CELL = 2;

const STATUS_CELL = 3;

const BUILD_CELL = 7;

const NO_LAYER = 0;

const Contents = Schema.Struct({ content: Schema.String });

const isContents = Schema.is(Contents);

interface Requirement {
  readonly code: string;
  readonly text: string;
  readonly status: string;
  readonly built: boolean;
}

interface Part {
  readonly name: string;
  readonly requirements: readonly Requirement[];
}

interface LayerProgress {
  readonly number: number;
  readonly name: string;
  readonly parts: readonly Part[];
}

interface Place {
  readonly layer: number;
  readonly name: string;
  readonly part: string;
}

interface Placed {
  readonly place: Place;
  readonly requirement: Requirement;
}

const OUTSIDE: Place = { layer: NO_LAYER, name: "", part: "" };

function cellOf(cells: readonly string[], index: number): string {
  return pipe(
    Arr.get(cells, index),
    Option.getOrElse(() => ""),
  );
}

function requirementOf(line: string): Requirement {
  const cells = pipe(Str.split(line, "|"), Arr.map(Str.trim));
  return {
    built: cellOf(cells, BUILD_CELL) === "built",
    code: cellOf(cells, CODE_CELL),
    status: cellOf(cells, STATUS_CELL),
    text: cellOf(cells, TEXT_CELL),
  };
}

function layerPlace(line: string): Place {
  const name = Str.replace(LAYER, "$<name>")(line);
  return { layer: Number(Str.replace(LAYER, "$<number>")(line)), name, part: name };
}

function nextPlace(place: Place, line: string): Place {
  if (LAYER.test(line)) {
    return layerPlace(line);
  }
  if (Str.startsWith(SECTION)(line)) {
    return OUTSIDE;
  }
  if (PART.test(line)) {
    return { ...place, part: Str.replace(PART, "$<name>")(line) };
  }
  return place;
}

function placedRows(text: string): readonly Placed[] {
  const rows: Placed[] = [];
  let place = OUTSIDE;
  for (const line of Str.split(text, "\n")) {
    place = nextPlace(place, line);
    if (place.layer !== NO_LAYER && ROW.test(line)) {
      rows.push({ place, requirement: requirementOf(line) });
    }
  }
  return rows;
}

function partsOf(rows: readonly Placed[]): readonly Part[] {
  return pipe(
    rows,
    Arr.map((row) => row.place.part),
    Arr.dedupe,
    Arr.map((name) => ({
      name,
      requirements: pipe(
        rows,
        Arr.filter((row) => row.place.part === name),
        Arr.map((row) => row.requirement),
      ),
    })),
  );
}

function layerOf(rows: readonly Placed[], name: string): LayerProgress {
  const mine = pipe(
    rows,
    Arr.filter((row) => row.place.name === name),
  );
  const number = pipe(
    Arr.head(mine),
    Option.map((row) => row.place.layer),
    Option.getOrElse(() => NO_LAYER),
  );
  return { name, number, parts: partsOf(mine) };
}

function layersOf(text: string): readonly LayerProgress[] {
  const rows = placedRows(text);
  return pipe(
    rows,
    Arr.map((row) => row.place.name),
    Arr.dedupe,
    Arr.map((name) => layerOf(rows, name)),
  );
}

function textOf(content: string): string {
  const decoded = Base64.decodeString(Str.replaceAll("\n", "")(content));
  return pipe(
    Result.getSuccess(decoded),
    Option.getOrElse(() => ""),
  );
}

function readProgress(): Effect.Effect<readonly LayerProgress[], GithubFailed> {
  return Effect.gen(function* readingProgress() {
    const json = yield* readJson(`/repos/${REPO}/contents/${PRD_PATH}`);
    if (!isContents(json)) {
      return yield* Effect.fail<GithubFailed>("github-failed");
    }
    return layersOf(textOf(json.content));
  });
}

export type { LayerProgress, Part, Requirement };
export { PRD_PATH, layersOf, readProgress };
