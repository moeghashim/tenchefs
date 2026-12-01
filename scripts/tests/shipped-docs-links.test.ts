import { Array as Arr, Option, String as Str, pipe } from "effect";
import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SOURCE = "https://github.com/mattpocock/cookout/blob/main/";
const SKILL = "skills/cookout/SKILL.md";
const SHIPPED_DOCS = [SKILL] as const;
const AGENT_QUICK_START = "docs/quick-starts/agent.md";
const PACKAGE_ROOT = '"$(npm root -g)/@ai-hero/cookout/';

function shippedFiles(): readonly string[] {
  const manifest: unknown = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
  if (typeof manifest === "object" && manifest !== null && "files" in manifest && Array.isArray(manifest.files)) {
    return pipe(
      manifest.files,
      Arr.filter((entry): entry is string => typeof entry === "string"),
    );
  }
  return [];
}

const SHIPPED_FILES = shippedFiles();

function linkTargets(doc: string): readonly string[] {
  const text = readFileSync(path.join(ROOT, doc), "utf8");
  return text.match(/(?<=\]\()[^)\s]+(?=\))/gu) ?? [];
}

function withoutAnchor(target: string): string {
  return target.replace(/#.*$/u, "");
}

function isShipped(file: string): boolean {
  return pipe(
    SHIPPED_FILES,
    Arr.some((entry) => file === entry || file.startsWith(`${entry}/`)),
  );
}

function relativeTargets(doc: string): readonly string[] {
  return pipe(
    linkTargets(doc),
    Arr.filter((target) => !/^[a-z]+:/u.test(target) && !target.startsWith("#")),
  );
}

function isMissingFromRepository(target: string): boolean {
  const file = withoutAnchor(target.slice(SOURCE.length));
  return !existsSync(path.join(ROOT, file));
}

function sourceTargets(doc: string): readonly string[] {
  return pipe(
    linkTargets(doc),
    Arr.filter((target) => target.startsWith(SOURCE)),
  );
}

function copiedSkill(): string {
  const text = readFileSync(path.join(ROOT, AGENT_QUICK_START), "utf8");
  const line = Option.getOrThrow(Arr.findFirst(Str.split(text, "\n"), Str.startsWith("cp -r ")));
  const start = line.indexOf(PACKAGE_ROOT) + PACKAGE_ROOT.length;
  return line.slice(start, line.indexOf('"', start));
}

it("the package ships the cookout skill and no other doc", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const shippedDocs = pipe(SHIPPED_FILES, Arr.filter(Str.endsWith(".md")));

  expect(shippedDocs).toStrictEqual([]);
  expect(isShipped(SKILL)).toBe(true);
});

it.each(SHIPPED_DOCS)("the npm-shipped %s links to the docs only by GitHub URL", { timeout: 1000 }, (doc) => {
  expect.hasAssertions();

  expect(relativeTargets(doc)).toStrictEqual([]);
  expect(sourceTargets(doc)).not.toStrictEqual([]);
});

it.each(SHIPPED_DOCS)(
  "every link from the npm-shipped %s to the cookout's source names a file in the repository",
  { timeout: 1000 },
  (doc) => {
    expect.hasAssertions();

    const missing = pipe(sourceTargets(doc), Arr.filter(isMissingFromRepository));

    expect(missing).toStrictEqual([]);
  },
);

it("the agent quick start copies the skill from where the package ships it", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const skill = copiedSkill();

  expect(skill).toBe("skills/cookout");
  expect(isShipped(skill)).toBe(true);
  expect(existsSync(path.join(ROOT, skill, "SKILL.md"))).toBe(true);
});
