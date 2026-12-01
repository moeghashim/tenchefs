import { Array as Arr, Option } from "effect";
import { existsSync, readFileSync } from "node:fs";

interface Page {
  readonly doc: string;
  readonly markdown: string;
}

interface RegionBlock {
  readonly code: string;
  readonly doc: string;
  readonly line: number;
  readonly path: string;
  readonly region: Option.Option<string>;
}

interface Regions {
  readonly blocks: readonly RegionBlock[];
  readonly read: (path: string) => Option.Option<string>;
}

const OPEN = "```ts region=";
const CLOSE = "```";
const END = "}";
const FIRST_LINE = 1;

function linesOf(code: readonly string[]): string {
  return code.map((line) => `${line}\n`).join("");
}

interface Target {
  readonly path: string;
  readonly region: Option.Option<string>;
}

const NOT_FOUND = -1;
const START = 0;

function targetOf(text: string): Target {
  const hash = text.indexOf("#");
  if (hash === NOT_FOUND) {
    return { path: text, region: Option.none() };
  }
  return { path: text.slice(START, hash), region: Option.some(text.slice(hash + FIRST_LINE)) };
}

function blockAt(lines: readonly string[], index: number, doc: string): readonly RegionBlock[] {
  const line = lines[index] ?? "";
  if (!line.startsWith(OPEN)) {
    return [];
  }
  const start = index + FIRST_LINE;
  const code = linesOf(lines.slice(start, lines.indexOf(CLOSE, start)));
  return [{ code, doc, line: start + FIRST_LINE, ...targetOf(line.slice(OPEN.length)) }];
}

function regionBlocksIn(page: Page): readonly RegionBlock[] {
  const lines = page.markdown.split("\n");
  return lines.flatMap((_line, index) => blockAt(lines, index, page.doc));
}

function declares(name: string): (line: string) => boolean {
  return (line) => new RegExp(String.raw`^(?:export )?(?:async )?function\*? ${name}\(`, "u").test(line);
}

function functionIn(source: string, name: string): Option.Option<string> {
  const lines = source.split("\n");
  return Option.flatMap(Arr.findFirstIndex(lines, declares(name)), (start) =>
    Option.map(
      Arr.findFirstIndex(lines.slice(start), (line) => line === END),
      (length) => linesOf(lines.slice(start, start + length + FIRST_LINE)),
    ),
  );
}

function regionOf(source: string, region: Option.Option<string>): Option.Option<string> {
  return Option.match(region, {
    onNone: () => Option.some(source),
    onSome: (name) => functionIn(source, name),
  });
}

function nameOf(block: RegionBlock): string {
  return Option.match(block.region, { onNone: () => block.path, onSome: (name) => `${block.path}#${name}` });
}

function differs(block: RegionBlock, region: string, at: string): readonly string[] {
  if (region === block.code) {
    return [];
  }
  return [`${at}: the block differs from its region ${nameOf(block)}; copy the region in`];
}

function regionFailure(block: RegionBlock, read: Regions["read"]): readonly string[] {
  const at = `${block.doc}:${String(block.line)}`;
  return Option.match(read(block.path), {
    onNone: () => [`${at}: no file ${block.path}`],
    onSome: (source) =>
      Option.match(regionOf(source, block.region), {
        onNone: () => [`${at}: ${nameOf(block)} names no top-level function`],
        onSome: (region) => differs(block, region, at),
      }),
  });
}

function regionFailures(regions: Regions): readonly string[] {
  return regions.blocks.flatMap((block) => regionFailure(block, regions.read));
}

function sourceAt(path: string): Option.Option<string> {
  return Option.map(Option.liftPredicate(path, existsSync), (found) => readFileSync(found, "utf8"));
}

export { regionBlocksIn, regionFailures, sourceAt };
