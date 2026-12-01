interface Reference {
  readonly calls: readonly string[];
  readonly exports: readonly string[];
  readonly file: string;
  readonly markdown: string;
}

interface Kind {
  readonly entry: "call" | "export";
  readonly missing: string;
  readonly unknown: string;
}

interface Coverage {
  readonly file: string;
  readonly kind: Kind;
  readonly markdown: string;
  readonly names: readonly string[];
}

const EXPORT_LIST = /^export \{ (?<names>.+) \};$/mu;
const EXPORT_DECLARATION = /^export (?:declare )?(?:class|const|function|interface|type) (?<name>\w+)/gmu;
const ENTRY = {
  call: /^#### `(?<name>\w+)`$/gmu,
  export: /^(?:### |- )`(?<name>\w+)`(?::|$)/gmu,
};
const EXPORT_KIND: Kind = { entry: "export", missing: "the export", unknown: "export of @ai-hero/cookout/sdk" };
const CALL_KIND: Kind = { entry: "call", missing: "the client call", unknown: "call of CookoutClient" };

function publicName(specifier: string): string {
  const [name = specifier] = specifier
    .replace(/^type /u, "")
    .split(" as ")
    .toReversed();
  return name;
}

function sdkExports(report: string): readonly string[] {
  const declared = Array.from(report.matchAll(EXPORT_DECLARATION), ([, name = ""]: readonly string[]) => name);
  const [, listed = ""] = EXPORT_LIST.exec(report) ?? [];
  const named = listed.split(", ").filter((specifier) => specifier !== "");
  return [...declared, ...named.map((specifier) => publicName(specifier))];
}

function gaps(coverage: Coverage): readonly string[] {
  const { file, kind, markdown, names } = coverage;
  const entries = Array.from(markdown.matchAll(ENTRY[kind.entry]), ([, name = ""]: readonly string[]) => name);
  const known = new Set(names);
  const documented = new Set(entries);
  const missing = names
    .filter((name) => !documented.has(name))
    .map((name) => `${file}: no entry for ${kind.missing} \`${name}\``);
  const unknown = entries
    .filter((name) => !known.has(name))
    .map((name) => `${file}: entry \`${name}\` names no ${kind.unknown}`);
  const repeated = [...documented]
    .filter((name) => entries.indexOf(name) !== entries.lastIndexOf(name))
    .map((name) => `${file}: more than one entry for \`${name}\``);
  return [...missing, ...unknown, ...repeated];
}

function sdkReferenceGaps(reference: Reference): readonly string[] {
  const { calls, exports, file, markdown } = reference;
  return [
    ...gaps({ file, kind: EXPORT_KIND, markdown, names: exports }),
    ...gaps({ file, kind: CALL_KIND, markdown, names: calls }),
  ];
}

export { sdkExports, sdkReferenceGaps };
