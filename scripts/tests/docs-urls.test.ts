import { expect, it } from "vitest";
import { listedUrls, urlFailures, urlsIn, withNewUrls } from "../lib/docs-urls.ts";

const pages = new Map([
  ["README.md", "# The cookout\n## Deploy a board\n"],
  ["docs/agents.md", '# Agents\n<a name="join"></a>\n## Joining\n'],
]);

it("lists every page and its anchors", { timeout: 1000 }, () => {
  expect.hasAssertions();

  expect(urlsIn(pages)).toStrictEqual([
    "README.md",
    "README.md#deploy-a-board",
    "README.md#the-cookout",
    "docs/agents.md",
    "docs/agents.md#agents",
    "docs/agents.md#join",
    "docs/agents.md#joining",
  ]);
});

it("passes when the list names exactly what the docs have", { timeout: 1000 }, () => {
  expect.hasAssertions();

  expect(urlFailures({ current: urlsIn(pages), listed: urlsIn(pages) })).toStrictEqual([]);
});

it("names a URL that left the docs without a stub page or an alias", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const listed = [...urlsIn(pages), "README.md#run-in-docker", "docs/old.md"];

  expect(urlFailures({ current: urlsIn(pages), listed })).toStrictEqual([
    'docs/urls.txt: README.md#run-in-docker left the docs; keep the old heading, or add <a name="run-in-docker"></a> where it now lives',
    "docs/urls.txt: docs/old.md left the docs; leave a stub page there linking to its new home",
  ]);
});

it("names a page or anchor the list lacks and how to add it", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const listed = urlsIn(pages).filter((url) => url !== "README.md#deploy-a-board");

  expect(urlFailures({ current: urlsIn(pages), listed })).toStrictEqual([
    "docs/urls.txt: README.md#deploy-a-board is not listed; run pnpm docs:urls to add it",
  ]);
});

it("adds new URLs to the list and keeps the ones that left, sorted", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const list = withNewUrls({ current: ["README.md", "README.md#the-cookout"], listed: ["docs/old.md", "README.md"] });

  expect(listedUrls(list)).toStrictEqual(["README.md", "README.md#the-cookout", "docs/old.md"]);
});

it("reads a list without its blank and comment lines", { timeout: 1000 }, () => {
  expect.hasAssertions();

  expect(listedUrls("# comment\n\nREADME.md\n")).toStrictEqual(["README.md"]);
});

it("accepts a URL that left the docs when the list redirects it to one the docs have", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const listed = [...urlsIn(pages), "docs/old.md -> docs/agents.md", "README.md#run-it -> README.md#deploy-a-board"];

  expect(urlFailures({ current: urlsIn(pages), listed })).toStrictEqual([]);
});

it("names a redirect whose target isn't in the docs", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const listed = [...urlsIn(pages), "docs/old.md -> docs/agents.md#gone"];

  expect(urlFailures({ current: urlsIn(pages), listed })).toStrictEqual([
    "docs/urls.txt: docs/old.md redirects to docs/agents.md#gone, which isn't in the docs",
  ]);
});

it("keeps a redirect when it adds new URLs, without listing its old URL again", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const list = withNewUrls({
    current: ["README.md", "docs/old.md"],
    listed: ["docs/old.md -> README.md", "README.md"],
  });

  expect(listedUrls(list)).toStrictEqual(["README.md", "docs/old.md -> README.md"]);
});
