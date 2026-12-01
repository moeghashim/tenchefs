import { exampleFailures, examplesIn } from "../lib/docs-examples.ts";
import { expect, it } from "vitest";

const fence = "```";

it("finds each ts block with the line its code starts on, and skips blocks in other languages", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const markdown = [
    "# A page",
    "",
    `${fence}ts`,
    "const one = 1;",
    fence,
    "",
    `${fence}sh`,
    "cookout whoami",
    fence,
    `${fence}tsx`,
    "const two = <b />;",
    fence,
    `${fence}ts`,
    "const three = 3;",
    "const four = 4;",
    fence,
  ].join("\n");

  expect(examplesIn({ doc: "docs/page.md", markdown })).toStrictEqual([
    { code: "const one = 1;\n", doc: "docs/page.md", line: 4 },
    { code: "const three = 3;\nconst four = 4;\n", doc: "docs/page.md", line: 14 },
  ]);
});

it("passes examples that typecheck against @ai-hero/cookout/sdk, each a module of its own", {
  timeout: 30_000,
}, () => {
  expect.hasAssertions();

  const examples = [
    {
      code: 'import { createCookoutClient } from "@ai-hero/cookout/sdk";\n\nconst client = createCookoutClient();\nawait client.whoami();\n',
      doc: "docs/a.md",
      line: 3,
    },
    { code: "const client = 1;\nexport { client };\n", doc: "docs/b.md", line: 9 },
  ];

  expect(exampleFailures(examples)).toStrictEqual([]);
});

it("names the doc and line of each type error in an example", { timeout: 30_000 }, () => {
  expect.hasAssertions();

  const examples = [
    { code: "const fine = 1;\nexport { fine };\n", doc: "docs/a.md", line: 3 },
    {
      code: 'import { createCookoutClient } from "@ai-hero/cookout/sdk";\n\nawait createCookoutClient().postMessage();\n',
      doc: "docs/b.md",
      line: 20,
    },
  ];

  expect(exampleFailures(examples)).toStrictEqual([
    expect.stringMatching(/^docs\/b\.md:22: TS2339: Property 'postMessage' does not exist/u),
  ]);
});
