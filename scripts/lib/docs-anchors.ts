const FENCE = /^\s{0,3}(?:```|~~~)/u;
const HEADING = /^\s{0,3}#{1,6}\s+(?<text>.*?)(?:\s+#+)?\s*$/u;
const ALIAS = /<a\s+(?:name|id)="(?<name>[^"]+)"/gu;
const FRONT_MATTER = /^---\n[\s\S]*?\n---\n/u;
const LINK_OR_IMAGE = /!?\[(?<label>[^\]]*)\]\([^)]*\)/gu;
const HTML_TAG = /<[^>]+>/gu;
const MARKUP = /[`*]/gu;
const PUNCTUATION = /[^\p{L}\p{M}\p{N}\s_-]/gu;
const FIRST = 0;
const NEXT = 1;

function githubSlug(heading: string): string {
  return heading
    .replaceAll(LINK_OR_IMAGE, "$<label>")
    .replaceAll(HTML_TAG, "")
    .replaceAll(MARKUP, "")
    .trim()
    .toLowerCase()
    .replaceAll(PUNCTUATION, "")
    .replaceAll(" ", "-");
}

function headingOf(line: string, fenced: boolean): readonly string[] {
  const match = HEADING.exec(line);
  if (fenced || match === null) {
    return [];
  }
  const { text = "" } = match.groups ?? {};
  return [text];
}

function headingsIn(markdown: string): readonly string[] {
  const headings: string[] = [];
  let fenced = false;
  for (const line of markdown.replace(FRONT_MATTER, "").split("\n")) {
    fenced = fenced !== FENCE.test(line);
    headings.push(...headingOf(line, fenced));
  }
  return headings;
}

function numbered(slugs: readonly string[]): readonly string[] {
  const seen = new Map<string, number>();
  return slugs.map((slug) => {
    const count = seen.get(slug) ?? FIRST;
    seen.set(slug, count + NEXT);
    if (count === FIRST) {
      return slug;
    }
    return `${slug}-${count}`;
  });
}

function aliasesIn(markdown: string): readonly string[] {
  return Array.from(markdown.matchAll(ALIAS), ([, name = ""]: readonly string[]) => name);
}

function anchorsIn(markdown: string): ReadonlySet<string> {
  return new Set([...numbered(headingsIn(markdown).map((heading) => githubSlug(heading))), ...aliasesIn(markdown)]);
}

export { anchorsIn, githubSlug, numbered };
