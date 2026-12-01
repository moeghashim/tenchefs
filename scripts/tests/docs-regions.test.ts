import { expect, it } from "vitest";
import { regionBlocksIn, regionFailures } from "../lib/docs-regions.ts";
import { Option } from "effect";

const fence = "```";
const SOURCE = "app/handler.ts";

const source = [
  'import { thing } from "./thing.ts";',
  "",
  "function one(): number {",
  "  return thing;",
  "}",
  "",
  "export function two(): number {",
  "  return one() + 1;",
  "}",
  "",
].join("\n");

function read(path: string): Option.Option<string> {
  return Option.liftPredicate(source, () => path === SOURCE);
}

it("finds each ts block that names a region, with the line its code starts on, and skips plain ts blocks", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const markdown = [
    "# A page",
    "",
    `${fence}ts`,
    "const plain = 1;",
    fence,
    "",
    `${fence}ts region=${SOURCE}#two`,
    "export function two(): number {",
    fence,
    `${fence}ts region=${SOURCE}`,
    "const whole = 1;",
    fence,
  ].join("\n");

  expect(regionBlocksIn({ doc: "docs/page.md", markdown })).toStrictEqual([
    {
      code: "export function two(): number {\n",
      doc: "docs/page.md",
      line: 8,
      path: SOURCE,
      region: Option.some("two"),
    },
    { code: "const whole = 1;\n", doc: "docs/page.md", line: 11, path: SOURCE, region: Option.none() },
  ]);
});

it("passes a block equal to the top-level function it names, or to the whole file when it names none", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const blocks = [
    {
      code: "function one(): number {\n  return thing;\n}\n",
      doc: "docs/a.md",
      line: 3,
      path: SOURCE,
      region: Option.some("one"),
    },
    {
      code: "export function two(): number {\n  return one() + 1;\n}\n",
      doc: "docs/a.md",
      line: 9,
      path: SOURCE,
      region: Option.some("two"),
    },
    { code: source, doc: "docs/a.md", line: 15, path: SOURCE, region: Option.none() },
  ];

  expect(regionFailures({ blocks, read })).toStrictEqual([]);
});

it("names the doc and line of a block that differs from its region, names no function, or names no file", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const blocks = [
    {
      code: "function one(): number {\n  return 2;\n}\n",
      doc: "docs/a.md",
      line: 3,
      path: SOURCE,
      region: Option.some("one"),
    },
    { code: "", doc: "docs/a.md", line: 9, path: SOURCE, region: Option.some("three") },
    { code: "", doc: "docs/b.md", line: 4, path: "app/gone.ts", region: Option.none() },
  ];

  expect(regionFailures({ blocks, read })).toStrictEqual([
    `docs/a.md:3: the block differs from its region ${SOURCE}#one; copy the region in`,
    `docs/a.md:9: ${SOURCE}#three names no top-level function`,
    "docs/b.md:4: no file app/gone.ts",
  ]);
});
