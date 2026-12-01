import { clientErrorCodes, errorCodes } from "../../app/modules/http/index.ts";
import { cliErrorCodes } from "../../app/modules/cli/server.ts";

interface RefusalCodes {
  readonly cli: readonly string[];
  readonly sdk: readonly string[];
  readonly server: readonly string[];
}

interface Reference {
  readonly codes: RefusalCodes;
  readonly file: string;
  readonly markdown: string;
}

interface Entry {
  readonly code: string;
  readonly section: string;
}

const refusalCodes: RefusalCodes = { cli: cliErrorCodes, sdk: clientErrorCodes, server: errorCodes };

const SERVER_SECTION = "## Codes from the server";
const CLI_SECTION = "## Codes from the CLI";
const SDK_SECTION = "## Codes from the SDK";
const SECTION_START = "## ";
const ENTRY_START = "### `";
const ENTRY_END = "`";

function homesOf({ cli, sdk, server }: RefusalCodes): ReadonlyMap<string, string> {
  const homes = new Map<string, string>();
  for (const [codes, section] of [
    [server, SERVER_SECTION],
    [sdk, SDK_SECTION],
    [cli, CLI_SECTION],
  ] as const) {
    for (const code of codes.filter((known) => !homes.has(known))) {
      homes.set(code, section);
    }
  }
  return homes;
}

function entriesIn(markdown: string): readonly Entry[] {
  let section = "";
  const entries: Entry[] = [];
  for (const line of markdown.split("\n")) {
    if (line.startsWith(SECTION_START)) {
      section = line;
    } else if (line.startsWith(ENTRY_START) && line.endsWith(ENTRY_END)) {
      entries.push({ code: line.slice(ENTRY_START.length, -ENTRY_END.length), section });
    }
  }
  return entries;
}

function refusalsReferenceGaps(reference: Reference): readonly string[] {
  const { codes, file, markdown } = reference;
  const homes = homesOf(codes);
  const entries = entriesIn(markdown);
  const documented = entries.map((entry) => entry.code);
  const missing = [...homes.keys()]
    .filter((code) => !documented.includes(code))
    .map((code) => `${file}: no entry for \`${code}\``);
  const unknown = documented
    .filter((code) => !homes.has(code))
    .map((code) => `${file}: entry \`${code}\` names no refusal code`);
  const repeated = [...new Set(documented)]
    .filter((code) => documented.indexOf(code) !== documented.lastIndexOf(code))
    .map((code) => `${file}: more than one entry for \`${code}\``);
  const misplaced = entries
    .filter(({ code, section }) => homes.has(code) && homes.get(code) !== section)
    .map(({ code }) => `${file}: entry \`${code}\` belongs under "${homes.get(code) ?? ""}"`);
  return [...missing, ...unknown, ...repeated, ...misplaced];
}

export { refusalCodes, refusalsReferenceGaps };
