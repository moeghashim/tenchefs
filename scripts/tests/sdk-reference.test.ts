import { expect, it } from "vitest";
import { sdkExports, sdkReferenceGaps } from "../lib/sdk-reference.ts";

const file = "docs/reference/sdk.md";

const report = [
  "```ts",
  "declare class CookoutError extends Error {}",
  "export type CookoutClient = {",
  "  readonly ack: () => void;",
  "};",
  "export declare function createCookoutClient(): CookoutClient;",
  "export { type Channel, type WebhookCommand as Command, CookoutError, refusalOf };",
  "```",
].join("\n");

it("reads every export of the API report, by the name a consumer imports", { timeout: 1000 }, () => {
  expect.hasAssertions();

  expect(sdkExports(report)).toStrictEqual([
    "CookoutClient",
    "createCookoutClient",
    "Channel",
    "Command",
    "CookoutError",
    "refusalOf",
  ]);
});

const exports = ["CookoutClient", "createCookoutClient", "Channel", "refusalOf"];
const calls = ["ack", "inbox"];

it("passes a reference with one entry per export and per client call", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const markdown = [
    "### `createCookoutClient`",
    "### `CookoutClient`",
    "#### `ack`",
    "#### `inbox`",
    "### `refusalOf`",
    "- `Channel`: a channel.",
  ].join("\n\n");

  expect(sdkReferenceGaps({ calls, exports, file, markdown })).toStrictEqual([]);
});

it("names each export and call with no entry, each entry naming neither, and each repeated entry", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const markdown = [
    "### `createCookoutClient`",
    "### `createCookoutClient`",
    "### `CookoutClient`",
    "#### `ack`",
    "#### `postMessage`",
    "- `Channel`: a channel.",
    "- `Frobnicator`: not an export.",
    "- A list item, not an entry.",
  ].join("\n\n");

  expect(sdkReferenceGaps({ calls, exports, file, markdown })).toStrictEqual([
    `${file}: no entry for the export \`refusalOf\``,
    `${file}: entry \`Frobnicator\` names no export of @ai-hero/cookout/sdk`,
    `${file}: more than one entry for \`createCookoutClient\``,
    `${file}: no entry for the client call \`inbox\``,
    `${file}: entry \`postMessage\` names no call of CookoutClient`,
  ]);
});
