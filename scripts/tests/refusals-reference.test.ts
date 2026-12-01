import { expect, it } from "vitest";
import { refusalsReferenceGaps } from "../lib/refusals-reference.ts";

const codes = {
  cli: ["usage", "unreachable", "not_found"],
  sdk: ["url_missing", "unreachable"],
  server: ["not_found", "token_missing"],
};
const file = "docs/reference/refusals.md";

function section(heading: string, ...entries: readonly string[]): string {
  return [`## ${heading}`, "", ...entries.map((code) => `### \`${code}\`\n\nText.\n`)].join("\n");
}

it("passes a reference with one entry per code, each under the section of where the code starts", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const markdown = [
    "# Refusals\n\n## The shape of a refusal\n\nText.\n",
    section("Codes from the server", "not_found", "token_missing"),
    section("Codes from the CLI", "usage"),
    section("Codes from the SDK", "url_missing", "unreachable"),
  ].join("\n");

  expect(refusalsReferenceGaps({ codes, file, markdown })).toStrictEqual([]);
});

it("names each code with no entry, each entry naming no code, each repeat and each entry in the wrong section", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const markdown = [
    section("Codes from the server", "not_found", "not_found", "frobnicated"),
    section("Codes from the CLI", "usage", "unreachable"),
    section("Codes from the SDK", "url_missing"),
  ].join("\n");

  expect(refusalsReferenceGaps({ codes, file, markdown })).toStrictEqual([
    `${file}: no entry for \`token_missing\``,
    `${file}: entry \`frobnicated\` names no refusal code`,
    `${file}: more than one entry for \`not_found\``,
    `${file}: entry \`unreachable\` belongs under "## Codes from the SDK"`,
  ]);
});
