import { readFileSync, readdirSync } from "node:fs";
import { anchorsIn } from "./docs-anchors.ts";
import path from "node:path";

interface Urls {
  readonly current: readonly string[];
  readonly listed: readonly string[];
}

const URL_LIST = "docs/urls.txt";
const HEADER = [
  "# Every page and heading anchor in README.md, docs/ (except docs/adr/, which is append-only) and skills/.",
  "# scripts/check-docs.ts fails when one leaves without a stub page or an <a name> alias, or a new one isn't here.",
  "# Add new ones with pnpm docs:urls. Remove a line only when nothing should land there any more.",
];
const COMMENT = "#";
const NONE = 0;

function pageUrls(page: string, text: string): readonly string[] {
  return [page, ...[...anchorsIn(text)].map((anchor) => `${page}#${anchor}`)];
}

function urlsIn(pages: ReadonlyMap<string, string>): readonly string[] {
  return [...pages].flatMap(([page, text]: readonly [string, string]) => pageUrls(page, text)).toSorted();
}

function listedUrls(list: string): readonly string[] {
  return list
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith(COMMENT));
}

function leftMessage(url: string): string {
  const [page = "", ...anchors] = url.split("#");
  if (anchors.length === NONE) {
    return `${URL_LIST}: ${page} left the docs; leave a stub page there linking to its new home`;
  }
  return `${URL_LIST}: ${url} left the docs; keep the old heading, or add <a name="${anchors.join("#")}"></a> where it now lives`;
}

function unlistedMessage(url: string): string {
  return `${URL_LIST}: ${url} is not listed; run pnpm docs:urls to add it`;
}

function urlFailures({ current, listed }: Urls): readonly string[] {
  const now = new Set(current);
  const known = new Set(listed);
  return [
    ...listed.filter((url) => !now.has(url)).map((url) => leftMessage(url)),
    ...current.filter((url) => !known.has(url)).map((url) => unlistedMessage(url)),
  ];
}

function withNewUrls({ current, listed }: Urls): string {
  return [...HEADER, ...new Set([...listed, ...current].toSorted()), ""].join("\n");
}

function markdownIn(dir: string): readonly string[] {
  return readdirSync(dir, { encoding: "utf8", recursive: true })
    .filter((file) => file.endsWith(".md"))
    .map((file) => path.join(dir, file));
}

function urlPages(): ReadonlyMap<string, string> {
  const pages = [
    "README.md",
    ...markdownIn("docs").filter((page) => !page.startsWith("docs/adr/")),
    ...markdownIn("skills"),
  ];
  return new Map(pages.map((page) => [page, readFileSync(page, "utf8")]));
}

export { URL_LIST, listedUrls, urlFailures, urlPages, urlsIn, withNewUrls };
