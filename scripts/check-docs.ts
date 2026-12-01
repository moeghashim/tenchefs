import { LEARN_IMAGES, imageFailures } from "./lib/docs-images.ts";
import { URL_LIST, listedUrls, urlFailures, urlPages, urlsIn } from "./lib/docs-urls.ts";
import { crossLinkFailures, referenceGaps } from "./lib/reference-gaps.ts";
import { exampleFailures, examplesIn } from "./lib/docs-examples.ts";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { regionBlocksIn, regionFailures, sourceAt } from "./lib/docs-regions.ts";
import { LEARN_SCREENS } from "./lib/screens.ts";
import { linkFailures } from "./lib/docs-links.ts";

const walk = (dir: string, keep: (path: string) => boolean): readonly string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`)
    .filter(keep);

const docs = [
  ...["AGENTS.md", "CLAUDE.md", "README.md"].filter((path) => existsSync(path)),
  ...readdirSync("packages")
    .map((name) => `packages/${name}/README.md`)
    .filter((path) => existsSync(path)),
  ...walk("docs", (path) => path.endsWith(".md") && !path.startsWith("docs/adr/")),
  ...walk("skills", (path) => path.endsWith(".md")),
];
const source = ["app", "packages/handler-example/app"]
  .flatMap((dir) => walk(dir, (path) => /\.tsx?$/u.test(path)))
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
const slug = (term: string) => term.toLowerCase().replaceAll(/[^a-z0-9]+/gu, "-");
const glossary = existsSync("GLOSSARY.md") ? readFileSync("GLOSSARY.md", "utf8") : "";
const terms = new Set([...glossary.matchAll(/^\*\*(.+?)\*\*:/gmu)].map((match) => slug(match[1] ?? "")));

const isSymbol = (code: string) => /^[A-Za-z_$][\w$]*$/u.test(code) && /[a-z][A-Z]|^[A-Z][a-z]/u.test(code);

const codeFailure = (doc: string, code: string): string | undefined => {
  if (/^[\w.-]+\/[\w./-]*$/u.test(code)) {
    return existsSync(code) ? undefined : `${doc}: missing path ${code}`;
  }
  return isSymbol(code) && !source.includes(code) ? `${doc}: missing symbol ${code}` : undefined;
};

const NAMES_LINT_RULES = "docs/lint-opt-outs.md";

function codeFailures(doc: string): readonly (string | undefined)[] {
  if (doc === NAMES_LINT_RULES) {
    return [];
  }
  return [...readFileSync(doc, "utf8").matchAll(/`([^`\s]+)`/gu)].map((match) => codeFailure(doc, match[1] ?? ""));
}

const CROSS_LINKED =
  /^(?:docs\/quick-starts\/|docs\/guides\/|docs\/learn\.md$|docs\/learn\/|skills\/cookout\/SKILL\.md$)/u;

const withExamples = docs.filter((doc) => doc === "README.md" || doc.startsWith("docs/"));

const failures = [
  ...docs.flatMap((doc) => linkFailures({ doc, terms })),
  ...docs.flatMap(codeFailures).filter((failure) => failure !== undefined),
  ...urlFailures({
    current: urlsIn(urlPages()),
    listed: listedUrls(readFileSync(URL_LIST, "utf8")),
  }),
  ...referenceGaps(),
  ...imageFailures({
    docs: new Map(docs.map((doc) => [doc, readFileSync(doc, "utf8")])),
    exists: existsSync,
    images: existsSync(LEARN_IMAGES) ? walk(LEARN_IMAGES, () => true) : [],
    screens: LEARN_SCREENS.map((screen) => screen.name),
  }),
  ...crossLinkFailures(docs.filter((doc) => CROSS_LINKED.test(doc))),
  ...exampleFailures(withExamples.flatMap((doc) => examplesIn({ doc, markdown: readFileSync(doc, "utf8") }))),
  ...regionFailures({
    blocks: withExamples.flatMap((doc) => regionBlocksIn({ doc, markdown: readFileSync(doc, "utf8") })),
    read: sourceAt,
  }),
];
for (const failure of failures) {
  console.error(failure);
}
process.exitCode = failures.length === 0 ? 0 : 1;
