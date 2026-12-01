interface CommandNode {
  readonly name: string;
  readonly subcommands: readonly { readonly commands: readonly CommandNode[] }[];
}

interface CommandPath {
  readonly leaf: boolean;
  readonly words: string;
}

interface Reference {
  readonly file: string;
  readonly markdown: string;
  readonly root: CommandNode;
}

const ENTRY_START = "### `cookout ";
const ENTRY_END = "`";
const NONE = 0;

function childrenOf(node: CommandNode): readonly CommandNode[] {
  return node.subcommands.flatMap((group) => group.commands);
}

function wordsOf(prefix: string, name: string): string {
  if (prefix === "") {
    return name;
  }
  return `${prefix} ${name}`;
}

function pathsUnder(node: CommandNode, prefix: string): readonly CommandPath[] {
  return childrenOf(node).flatMap((child) => {
    const words = wordsOf(prefix, child.name);
    const path: CommandPath = { leaf: childrenOf(child).length === NONE, words };
    return pathsUnder(child, words).toSpliced(NONE, NONE, path);
  });
}

function entriesIn(markdown: string): readonly string[] {
  return markdown
    .split("\n")
    .filter((line) => line.startsWith(ENTRY_START) && line.endsWith(ENTRY_END))
    .map((line) => line.slice(ENTRY_START.length, -ENTRY_END.length));
}

function cliReferenceGaps(reference: Reference): readonly string[] {
  const { file, markdown, root } = reference;
  const paths = pathsUnder(root, "");
  const known = new Set(paths.map((path) => path.words));
  const entries = entriesIn(markdown);
  const documented = new Set(entries);
  const missing = paths
    .filter((path) => path.leaf && !documented.has(path.words))
    .map((path) => `${file}: no entry for \`cookout ${path.words}\``);
  const unknown = entries
    .filter((words) => !known.has(words))
    .map((words) => `${file}: entry \`cookout ${words}\` names no cookout command`);
  const repeated = [...documented]
    .filter((words) => entries.indexOf(words) !== entries.lastIndexOf(words))
    .map((words) => `${file}: more than one entry for \`cookout ${words}\``);
  return [...missing, ...unknown, ...repeated];
}

function cliVerbs(root: CommandNode): readonly string[] {
  return pathsUnder(root, "").map((path) => `cookout ${path.words}`);
}

export { cliReferenceGaps, cliVerbs };
