interface RouteName {
  readonly method: string;
  readonly path: string;
}

interface Reference {
  readonly file: string;
  readonly markdown: string;
  readonly routes: readonly RouteName[];
}

const ENTRY = /^### `[A-Z]+ \/v1\/\S*`$/gmu;
const ENTRY_START = "### `";
const ENTRY_END = -1;

function entriesIn(markdown: string): readonly string[] {
  return (markdown.match(ENTRY) ?? []).map((line) => line.slice(ENTRY_START.length, ENTRY_END));
}

function httpApiReferenceGaps(reference: Reference): readonly string[] {
  const { file, markdown, routes } = reference;
  const known = routes.map((route) => `${route.method} ${route.path}`);
  const entries = entriesIn(markdown);
  const documented = new Set(entries);
  const missing = known.filter((route) => !documented.has(route)).map((route) => `${file}: no entry for \`${route}\``);
  const unknown = entries
    .filter((route) => !known.includes(route))
    .map((route) => `${file}: entry \`${route}\` names no route`);
  const repeated = [...documented]
    .filter((route) => entries.indexOf(route) !== entries.lastIndexOf(route))
    .map((route) => `${file}: more than one entry for \`${route}\``);
  return [...missing, ...unknown, ...repeated];
}

export { httpApiReferenceGaps };
