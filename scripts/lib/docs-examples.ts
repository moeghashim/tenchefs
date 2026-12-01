import { field, parseJson, text } from "./json.ts";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tool } from "./tools.ts";

interface Example {
  readonly code: string;
  readonly doc: string;
  readonly line: number;
}

interface Page {
  readonly doc: string;
  readonly markdown: string;
}

const OPEN = "```ts";
const CLOSE = "```";
const SDK = "@ai-hero/cookout/sdk";
const CACHE = "node_modules/.cache";
const DIAGNOSTIC = /(?:^|\/)example-(?<index>\d+)\.ts\((?<line>\d+),\d+\): error (?<error>TS\d+: .*)$/gu;
const FIRST_LINE = 1;

function examplesIn(page: Page): readonly Example[] {
  const { doc, markdown } = page;
  const lines = markdown.split("\n");
  return lines.flatMap((line, index) => {
    if (line !== OPEN) {
      return [];
    }
    const start = index + FIRST_LINE;
    const end = lines.indexOf(CLOSE, start);
    const code = lines
      .slice(start, end)
      .map((codeLine) => `${codeLine}\n`)
      .join("");
    return [{ code, doc, line: start + FIRST_LINE }];
  });
}

function sdkEntry(): string {
  const exports = field(parseJson(readFileSync("package.json", "utf8")), "exports");
  return path.resolve(text(field(exports, "./sdk")) ?? "");
}

function fileOf(index: number): string {
  return `example-${String(index)}.ts`;
}

function projectFor(dir: string, examples: readonly Example[]): string {
  for (const [index, example] of examples.entries()) {
    writeFileSync(path.join(dir, fileOf(index)), example.code);
  }
  const project = path.join(dir, "tsconfig.json");
  const config = {
    compilerOptions: {
      incremental: false,
      moduleDetection: "force",
      paths: { [SDK]: [sdkEntry()] },
      plugins: [],
      tsBuildInfoFile: null,
    },
    extends: path.resolve("tsconfig.json"),
    files: examples.map((_example, index) => fileOf(index)),
    include: [],
  };
  writeFileSync(project, JSON.stringify(config));
  return project;
}

function located(examples: readonly Example[], output: string): string {
  const found = Array.from(output.matchAll(DIAGNOSTIC), ([, index = "", line = "", error = ""]: readonly string[]) =>
    examples
      .filter((_example, at) => String(at) === index)
      .map((example) => `${example.doc}:${String(example.line + Number(line) - FIRST_LINE)}: ${error}`),
  ).flat();
  const [failure = `docs examples: ${output}`] = found;
  return failure;
}

function exampleFailures(examples: readonly Example[]): readonly string[] {
  mkdirSync(CACHE, { recursive: true });
  const dir = mkdtempSync(path.join(CACHE, "docs-examples-"));
  try {
    const run = tool("tsc", ["-p", projectFor(dir, examples), "--pretty", "false"]);
    if (!run.ok) {
      return [`docs examples: ${run.reason}`];
    }
    return `${run.value.stdout}${run.value.stderr}`
      .split("\n")
      .filter((output) => output !== "" && !output.startsWith(" "))
      .map((output) => located(examples, output));
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}

export { exampleFailures, examplesIn };
