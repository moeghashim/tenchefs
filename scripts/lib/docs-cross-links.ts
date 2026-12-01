import { githubSlug, numbered } from "./docs-anchors.ts";
import path from "node:path";

interface Page {
  readonly file: string;
  readonly markdown: string;
}

interface Mentions extends Page {
  readonly targets: ReadonlyMap<string, string>;
}

interface Kind {
  readonly mentioned: boolean;
  readonly names: readonly string[];
  readonly reference: Page;
}

interface Line {
  readonly level: number;
  readonly number: number;
  readonly text: string;
  readonly title: string;
}

interface Bullet {
  readonly name: string;
  readonly text: string;
}

interface Section {
  readonly anchor: string;
  readonly bullets: readonly Bullet[];
  readonly entry: string;
  readonly intro: string;
  readonly level: number;
}

interface Entry {
  readonly anchor: string;
  readonly name: string;
}

interface Span {
  readonly at: number;
  readonly code: string;
}

interface Link {
  readonly end: number;
  readonly start: number;
  readonly target: string;
}

const FENCE = /^\s{0,3}(?:```|~~~)/u;
const HEADING = /^\s{0,3}(?<marks>#{1,6})\s+(?<title>.*?)(?:\s+#+)?\s*$/u;
const ENTRY_HEADING = /^`(?<name>[^`]+)`$/u;
const ENTRY_BULLET = /^- `(?<name>[\w$]+)`:/u;
const CODE = /`(?<code>[^`\n]+)`/gu;
const LINK = /\[(?<label>(?:[^[\]]|\[[^\]]*\])*)\]\((?<target>[^)\s]+)\)/gu;
const LEARN = /\]\((?:[^)\s]*\/)?learn(?:\.md|\/[\w-]+\.md)#[^)\s]+\)/u;
const REPOSITORY = "https://github.com/mattpocock/cookout/blob/main/";
const EXTERNAL = /^[a-z]+:/u;
const LEARN_PAGE = "docs/learn.md";
const SEPARATORS = new Set(["?", "(", "="]);
const WORDS = " ";
const NOT_A_HEADING = 0;
const FIRST_LINE = 1;
const BRACKET = 1;
const START = 0;
const NO_SECTION: Section = { anchor: "", bullets: [], entry: "", intro: "", level: NOT_A_HEADING };

function lineOf(text: string, index: number): Line {
  const [, marks = "", title = ""] = HEADING.exec(text) ?? [];
  return { level: marks.length, number: index + FIRST_LINE, text, title };
}

function linesOf(markdown: string): readonly Line[] {
  let fenced = false;
  return markdown.split("\n").flatMap((text, index) => {
    const fence = FENCE.test(text);
    fenced = fenced !== fence;
    if (fenced || fence) {
      return [];
    }
    return [lineOf(text, index)];
  });
}

function isHeading(line: Line): boolean {
  return line.level > NOT_A_HEADING;
}

function headingEntry(line: Line): string {
  const [, name = ""] = ENTRY_HEADING.exec(line.title) ?? [];
  return name;
}

function bulletEntry(line: Line): string {
  const [, name = ""] = ENTRY_BULLET.exec(line.text) ?? [];
  return name;
}

function groupsOf(lines: readonly Line[]): readonly (readonly Line[])[] {
  const groups: (readonly Line[])[] = [];
  let group: Line[] = [];
  for (const line of lines) {
    if (isHeading(line)) {
      groups.push(group);
      group = [];
    }
    group.push(line);
  }
  return [...groups, group];
}

function sectionOf(group: readonly Line[], anchor: string): Section {
  const [first = lineOf("", START)] = group;
  const lines: readonly Bullet[] = group.map((line) => ({ name: bulletEntry(line), text: line.text }));
  return {
    anchor,
    bullets: lines.filter((line) => line.name !== ""),
    entry: headingEntry(first),
    intro: lines
      .filter((line) => line.name === "")
      .map((line) => line.text)
      .join("\n"),
    level: first.level,
  };
}

function sectionsOf(markdown: string): readonly Section[] {
  const lines = linesOf(markdown);
  const anchors = ["", ...numbered(lines.filter((line) => isHeading(line)).map((line) => githubSlug(line.title)))];
  return groupsOf(lines).map((group, index) => sectionOf(group, anchors[index] ?? ""));
}

function bulletEntries(section: Section): readonly Entry[] {
  return section.bullets.map((bullet) => ({ anchor: section.anchor, name: bullet.name }));
}

function entriesIn(markdown: string): readonly Entry[] {
  const sections = sectionsOf(markdown);
  const headed: readonly Entry[] = sections.map((section) => ({ anchor: section.anchor, name: section.entry }));
  return [...headed, ...sections.flatMap((section) => bulletEntries(section))].filter((entry) => entry.name !== "");
}

function targetsOf(kinds: readonly Kind[]): ReadonlyMap<string, string> {
  const targets = new Map<string, string>();
  for (const { names, reference } of kinds.filter((kind) => kind.mentioned)) {
    const anchors = new Map(entriesIn(reference.markdown).map((entry) => [entry.name, entry.anchor]));
    for (const name of names.filter((known) => anchors.has(known) && !targets.has(known))) {
      targets.set(name, `${reference.file}#${anchors.get(name) ?? ""}`);
    }
  }
  return targets;
}

function follows(name: string, code: string): boolean {
  const next = code.charAt(name.length);
  return code.startsWith(name) && (SEPARATORS.has(next) || (next === WORDS && name.includes(WORDS)));
}

function mentioned(code: string, targets: ReadonlyMap<string, string>): string {
  const [longest = ""] = [...targets.keys()]
    .filter((name) => code === name || follows(name, code))
    .toSorted((left, right) => right.length - left.length);
  return longest;
}

function pageOf(file: string, page: string): string {
  if (page === "") {
    return file;
  }
  return path.join(path.dirname(file), page);
}

function resolved(file: string, target: string): string {
  if (target.startsWith(REPOSITORY)) {
    return target.slice(REPOSITORY.length);
  }
  if (EXTERNAL.test(target)) {
    return target;
  }
  const [page = "", ...anchor] = target.split("#");
  return [pageOf(file, page), ...anchor].join("#");
}

function linksIn(text: string): readonly Link[] {
  const links: Link[] = [];
  for (const match of text.matchAll(LINK)) {
    const [, label = "", target = ""] = match;
    links.push({ end: match.index + BRACKET + label.length, start: match.index + BRACKET, target });
  }
  return links;
}

function spansIn(text: string): readonly Span[] {
  const spans: Span[] = [];
  for (const match of text.matchAll(CODE)) {
    const [, code = ""] = match;
    spans.push({ at: match.index, code });
  }
  return spans;
}

function spanFailures(page: Mentions, line: Line, span: Span): readonly string[] {
  const name = mentioned(span.code, page.targets);
  const entry = page.targets.get(name) ?? "";
  const linked = linksIn(line.text).some(
    (link) => link.start <= span.at && span.at < link.end && resolved(page.file, link.target) === entry,
  );
  if (name === "" || linked) {
    return [];
  }
  return [`${page.file}:${line.number}: \`${span.code}\` mentions ${name} but doesn't link its entry, ${entry}`];
}

function mentionFailures(page: Mentions): readonly string[] {
  return linesOf(page.markdown)
    .filter((line) => !isHeading(line))
    .flatMap((line) => spansIn(line.text).flatMap((span) => spanFailures(page, line, span)));
}

function learns(text: string): boolean {
  return LEARN.test(text);
}

function parentIntro(sections: readonly Section[], index: number, level: number): string {
  return (sections.slice(START, index).findLast((section) => section.level < level) ?? NO_SECTION).intro;
}

function learnLinkFailures({ names, reference }: Kind): readonly string[] {
  const known = new Set(names);
  const sections = sectionsOf(reference.markdown);
  const headed = sections
    .filter(
      (section, index) =>
        known.has(section.entry) && !learns(section.intro) && !learns(parentIntro(sections, index, section.level)),
    )
    .map((section) => section.entry);
  const listed = sections.flatMap((section) =>
    section.bullets
      .filter((bullet) => known.has(bullet.name) && !learns(bullet.text) && !learns(section.intro))
      .map((bullet) => bullet.name),
  );
  return [...headed, ...listed].map((name) => `${reference.file}: entry \`${name}\` links to no ${LEARN_PAGE} heading`);
}

export { type Kind, learnLinkFailures, mentionFailures, targetsOf };
