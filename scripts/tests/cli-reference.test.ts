import { expect, it } from "vitest";
import { cliReferenceGaps } from "../lib/cli-reference.ts";

interface Node {
  readonly name: string;
  readonly subcommands: readonly { readonly commands: readonly Node[] }[];
}

function leaf(name: string): Node {
  return { name, subcommands: [] };
}

function group(name: string, commands: readonly Node[]): Node {
  return { name, subcommands: [{ commands }] };
}

const root = group("cookout", [leaf("ack"), group("message", [leaf("post"), leaf("list")]), leaf("watch")]);
const file = "docs/reference/cli.md";

function entries(...words: readonly string[]): string {
  return words.map((word) => `### \`cookout ${word}\`\n\nText.\n`).join("\n");
}

it("passes a reference with one entry per verb, and an entry for a command with subcommands", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const markdown = entries("ack", "message", "message post", "message list", "watch");

  expect(cliReferenceGaps({ file, markdown, root })).toStrictEqual([]);
});

it("names each verb with no entry, each entry naming no command, and each repeated entry", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const markdown = `${entries("ack", "ack", "message post", "message delete")}\n### cookout watch, not code\n`;

  expect(cliReferenceGaps({ file, markdown, root })).toStrictEqual([
    `${file}: no entry for \`cookout message list\``,
    `${file}: no entry for \`cookout watch\``,
    `${file}: entry \`cookout message delete\` names no cookout command`,
    `${file}: more than one entry for \`cookout ack\``,
  ]);
});
