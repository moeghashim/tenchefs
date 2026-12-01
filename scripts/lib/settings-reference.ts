import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const SETTINGS_PAGE = "docs/reference/settings.md";

const VARIABLE = /["'`](?<quoted>[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*)["'`]|\benv\.(?<member>[A-Z][A-Z0-9_]*)/gu;

function configReads(): ReadonlySet<string> {
  const files = execFileSync("git", ["ls-files", "app/modules/config"], { encoding: "utf8" })
    .split("\n")
    .filter((file) => file !== "" && !file.includes("/tests/"));
  const source = files.map((file) => readFileSync(file, "utf8")).join("\n");
  return new Set(
    Array.from(source.matchAll(VARIABLE), ([, quoted = "", member = ""]: readonly string[]) => `${quoted}${member}`),
  );
}

const ENTRY = /^### `(?<name>[^`]+)`\s*$/gmu;
const ONCE = 1;
const NONE = 0;

interface SettingsPage {
  readonly page: string;
  readonly path: string;
  readonly reads: ReadonlySet<string>;
}

function entryCounts(page: string): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const [, name = ""] of page.matchAll(ENTRY)) {
    counts.set(name, (counts.get(name) ?? NONE) + ONCE);
  }
  return counts;
}

function readFinding(path: string, name: string, entries: number): readonly string[] {
  if (entries < ONCE) {
    return [`config reads ${name}, but ${path} has no entry for it, such as "### \`${name}\`".`];
  }
  if (entries > ONCE) {
    return [`${path} has ${entries} entries for ${name}; keep one, so the page says each setting once.`];
  }
  return [];
}

function settingsReferenceFindings(settings: SettingsPage): readonly string[] {
  const counts = entryCounts(settings.page);
  return [
    ...[...settings.reads].flatMap((name) => readFinding(settings.path, name, counts.get(name) ?? NONE)),
    ...[...counts.keys()]
      .filter((name) => !settings.reads.has(name))
      .map((name) => `${settings.path} has an entry for ${name}, but config never reads it.`),
  ];
}

export { SETTINGS_PAGE, configReads, settingsReferenceFindings };
