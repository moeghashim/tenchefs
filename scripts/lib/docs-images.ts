import path from "node:path";

interface Images {
  readonly docs: ReadonlyMap<string, string>;
  readonly exists: (file: string) => boolean;
  readonly images: readonly string[];
  readonly screens: readonly string[];
}

interface Reference {
  readonly doc: string;
  readonly file: string;
  readonly target: string;
}

const MARKDOWN_IMAGE = /!\[[^\]]*\]\((?<target>[^)\s]+)\)/gu;
const IMG_TAG = /<img\s[^>]*?src="(?<target>[^"]+)"/gu;
const EXTERNAL = /^[a-z]+:/u;
const LEARN_IMAGES = "docs/learn/images";

function withoutAnchor(target: string): string {
  const [file = ""] = target.split("#");
  return file;
}

function referencesIn(doc: string, markdown: string): readonly Reference[] {
  const targets = [...markdown.matchAll(MARKDOWN_IMAGE), ...markdown.matchAll(IMG_TAG)].map(
    ([, target = ""]: readonly string[]) => target,
  );
  return targets
    .filter((target) => !EXTERNAL.test(target))
    .map((target) => ({ doc, file: path.join(path.dirname(doc), withoutAnchor(target)), target }));
}

function missingFailures(references: readonly Reference[], exists: Images["exists"]): readonly string[] {
  return references
    .filter((reference) => !exists(reference.file))
    .map((reference) => `${reference.doc}: image ${reference.target} doesn't exist`);
}

function screenOf(image: string): string {
  return path.basename(image, path.extname(image));
}

function unreferenced(image: string, referenced: ReadonlySet<string>): readonly string[] {
  if (referenced.has(image)) {
    return [];
  }
  return [`${image}: no doc references it`];
}

function unproduced(image: string, screens: readonly string[]): readonly string[] {
  const screen = screenOf(image);
  if (screens.includes(screen)) {
    return [];
  }
  return [`${image}: no named screen produces it; add a Learn screen named ${screen} to scripts/lib/screens.ts`];
}

function imageFailures({ docs, exists, images, screens }: Images): readonly string[] {
  const references = [...docs].flatMap(([doc, markdown]: readonly [string, string]) => referencesIn(doc, markdown));
  const referenced = new Set(references.map((reference) => reference.file));
  return [
    ...missingFailures(references, exists),
    ...images.flatMap((image) => [...unreferenced(image, referenced), ...unproduced(image, screens)]),
  ];
}

export { LEARN_IMAGES, imageFailures };
