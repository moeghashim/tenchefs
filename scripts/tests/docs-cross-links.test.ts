import { expect, it } from "vitest";
import { learnLinkFailures, mentionFailures, targetsOf } from "../lib/docs-cross-links.ts";

const cli = {
  file: "docs/reference/cli.md",
  markdown: "# CLI\n\n## Run a board\n\n### `cookout ack`\n\nAcks.\n\n### `cookout identity trigger set`\n\nSets.\n",
};
const sdk = {
  file: "docs/reference/sdk.md",
  markdown:
    "# SDK\n\n## Types\n\n### Identities\n\n- `Identity`: an identity.\n\n### Messages\n\n- `Reply`: a reply.\n",
};
const settings = { file: "docs/reference/settings.md", markdown: "# Settings\n\n### `COOKOUT_URL`\n\nThe board.\n" };
const targets = targetsOf([
  { mentioned: true, names: ["cookout ack", "cookout identity trigger set", "cookout frobnicate"], reference: cli },
  { mentioned: true, names: ["Identity", "Reply"], reference: sdk },
  { mentioned: true, names: ["COOKOUT_URL"], reference: settings },
  { mentioned: false, names: ["Message"], reference: sdk },
]);
const file = "docs/guides/a-guide.md";

it("passes a mention that links its Reference entry, by a relative link or the skill's GitHub URL", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const markdown = [
    "Run [`cookout ack <id>`](../reference/cli.md#cookout-ack), or",
    "[`cookout identity trigger set <name> <url>`](https://github.com/mattpocock/cookout/blob/main/docs/reference/cli.md#cookout-identity-trigger-set).",
    "Set [`COOKOUT_URL=https://board`](../reference/settings.md#cookout_url) and read a [`Reply`](../reference/sdk.md#messages).",
    "```sh",
    "cookout ack `1`",
    "```",
    "## Run `cookout ack` in a heading",
    "`cookout --version` and `COOKOUT_URL ignored` and `Message` name no entry.",
  ].join("\n");

  expect(mentionFailures({ file, markdown, targets })).toStrictEqual([]);
});

it("names each mention that links nothing, or links somewhere other than its entry", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const markdown = "Run `cookout ack 7`.\n\nRead an [`Identity`](../reference/sdk.md#messages) and `COOKOUT_URL`.";

  expect(mentionFailures({ file, markdown, targets })).toStrictEqual([
    `${file}:1: \`cookout ack 7\` mentions cookout ack but doesn't link its entry, docs/reference/cli.md#cookout-ack`,
    `${file}:3: \`Identity\` mentions Identity but doesn't link its entry, docs/reference/sdk.md#identities`,
    `${file}:3: \`COOKOUT_URL\` mentions COOKOUT_URL but doesn't link its entry, docs/reference/settings.md#cookout_url`,
  ]);
});

it("passes an entry that links to a learn.md heading itself or in the intro of the section it sits in", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const markdown = [
    "# CLI",
    "## Run a board",
    "Concepts: [Admin](../learn.md#admin).",
    "### `cookout board start`",
    "Serves.",
    "## Messages",
    "### `cookout ack`",
    "Acks. Concept: [Ack](../learn.md#ack).",
    "### Types",
    "Concepts: [Reply](../learn.md#reply).",
    "- `Reply`: a reply.",
    "- `Identity`: an identity, see [Identity](../learn.md#identity).",
  ].join("\n\n");
  const names = ["cookout board start", "cookout ack", "Reply", "Identity"];

  expect(learnLinkFailures({ mentioned: true, names, reference: { file: cli.file, markdown } })).toStrictEqual([]);
});

it("names each entry with no learn.md link of its own or in its section's intro", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const markdown = [
    "# CLI",
    "## Messages",
    "### `cookout ack`",
    "Acks. Concept: [Ack](../learn.md#ack).",
    "### `cookout board start`",
    "Serves.",
    "### Types",
    "- `Reply`: a reply, see [Reply](../learn.md#reply).",
    "- `Identity`: an identity.",
    "- `Unknown`: not a name.",
  ].join("\n\n");
  const names = ["cookout board start", "cookout ack", "Reply", "Identity"];

  expect(learnLinkFailures({ mentioned: true, names, reference: { file: cli.file, markdown } })).toStrictEqual([
    `${cli.file}: entry \`cookout board start\` links to no docs/learn.md heading`,
    `${cli.file}: entry \`Identity\` links to no docs/learn.md heading`,
  ]);
});

it("passes an entry that links to a heading on a Learn page under docs/learn/", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const markdown = [
    "# CLI",
    "## Messages",
    "### `cookout thread close`",
    "Closes. Concept: [Closed thread](../learn/channels-and-threads.md#closed-thread).",
    "### `cookout board start`",
    "Serves. Concept: [Learn](../learn/README.md).",
  ].join("\n\n");
  const names = ["cookout thread close", "cookout board start"];

  expect(learnLinkFailures({ mentioned: true, names, reference: { file: cli.file, markdown } })).toStrictEqual([
    `${cli.file}: entry \`cookout board start\` links to no docs/learn.md heading`,
  ]);
});
