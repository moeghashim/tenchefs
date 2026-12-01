import { existsSync, readFileSync, statSync } from "node:fs";
import { anchorsIn } from "./docs-anchors.ts";
import path from "node:path";

interface Link {
  readonly anchor: string;
  readonly doc: string;
  readonly resolved: string;
  readonly target: string;
  readonly terms: ReadonlySet<string>;
}

interface Page {
  readonly doc: string;
  readonly terms: ReadonlySet<string>;
}

const LINK = /\]\((?<target>[^)\s]+)\)/gu;
const EXTERNAL = /^[a-z]+:/u;
const GLOSSARY = "GLOSSARY.md";
const MARKDOWN = ".md";
const NONE = 0;

function glossaryFailures({ anchor, doc, target, terms }: Link): readonly string[] {
  if (terms.has(anchor)) {
    return [];
  }
  return [`${doc}: ${target} names no GLOSSARY.md term`];
}

function anchorFailures(link: Link): readonly string[] {
  if (link.resolved.endsWith(GLOSSARY)) {
    return glossaryFailures(link);
  }
  if (!link.resolved.endsWith(MARKDOWN) || statSync(link.resolved).isDirectory()) {
    return [];
  }
  if (anchorsIn(readFileSync(link.resolved, "utf8")).has(link.anchor)) {
    return [];
  }
  return [`${link.doc}: ${link.target} names no heading or <a name> alias in ${link.resolved}`];
}

function resolvedPath(doc: string, file: string): string {
  if (file === "") {
    return doc;
  }
  return path.join(path.dirname(doc), file);
}

function failuresOf({ doc, terms }: Page, target: string): readonly string[] {
  const [file = "", ...anchors] = target.split("#");
  const resolved = resolvedPath(doc, file);
  if (EXTERNAL.test(target)) {
    return [];
  }
  if (!existsSync(resolved)) {
    return [`${doc}: link to missing ${target}`];
  }
  if (anchors.length === NONE) {
    return [];
  }
  return anchorFailures({ anchor: anchors.join("#"), doc, resolved, target, terms });
}

function linkFailures(page: Page): readonly string[] {
  const targets = Array.from(
    readFileSync(page.doc, "utf8").matchAll(LINK),
    ([, target = ""]: readonly string[]) => target,
  );
  return targets.flatMap((target) => failuresOf(page, target));
}

export { linkFailures };
