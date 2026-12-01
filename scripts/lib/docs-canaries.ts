import { cliGaps, httpApiGaps, referenceKinds } from "./reference-gaps.ts";
import { exampleFailures, examplesIn } from "./docs-examples.ts";
import { learnLinkFailures, mentionFailures, targetsOf } from "./docs-cross-links.ts";
import { listedUrls, urlFailures, urlsIn } from "./docs-urls.ts";
import { refusalCodes, refusalsReferenceGaps } from "./refusals-reference.ts";
import { regionBlocksIn, regionFailures, sourceAt } from "./docs-regions.ts";
import { sdkExports, sdkReferenceGaps } from "./sdk-reference.ts";
import { cookoutClientCalls } from "./sdk-calls.ts";
import { linkFailures } from "./docs-links.ts";
import { readFileSync } from "node:fs";

interface DocsCanary {
  readonly caught: boolean;
  readonly code: string;
  readonly file: string;
  readonly planted: boolean;
}

const ROOT = "lint/canary/docs";
const CLI_REFERENCE = `${ROOT}/cli.md`;
const HTTP_API_REFERENCE = `${ROOT}/http-api.md`;
const NO_ROUTE_ENTRY = "no entry for `GET /v1/health`";
const NO_ROUTE = "entry `POST /v1/frobnicate` names no route";
const NO_ENTRY = "no entry for `cookout ack`";
const NO_COMMAND = "entry `cookout frobnicate` names no cookout command";
const REFUSALS_REFERENCE = `${ROOT}/refusals.md`;
const NO_REFUSAL_ENTRY = "no entry for `not_found`";
const NO_REFUSAL_CODE = "entry `frobnicated` names no refusal code";
const MISPLACED_REFUSAL = 'entry `usage` belongs under "## Codes from the CLI"';
const README = `${ROOT}/README.md`;
const SDK_REFERENCE = `${ROOT}/sdk.md`;
const SDK_NO_ENTRY = "no entry for the export `refusalOf`";
const SDK_NO_EXPORT = "entry `frobnicate` names no export of @ai-hero/cookout/sdk";
const SDK_NO_CALL = "entry `postMessage` names no call of CookoutClient";
const EXAMPLES = `${ROOT}/examples.md`;
const EXAMPLE_ERROR = "TS2339";
const URLS = `${ROOT}/urls.txt`;
const REGIONS = `${ROOT}/regions.md`;
const REGION_DIFFERS = "the block differs from its region";
const CROSS_LINKS = `${ROOT}/cross-links.md`;
const LEARN_LINKS = `${ROOT}/learn-links.md`;
const UNLINKED = "`cookout ack` mentions cookout ack but doesn't link its entry";
const LINKED = "`cookout whoami` mentions";
const NO_LEARN = "entry `cookout ack` links to no docs/learn.md heading";
const LEARNS = "entry `cookout whoami` links to no";

function cliReferenceCanaries(): readonly DocsCanary[] {
  const gaps = cliGaps(CLI_REFERENCE);
  return [NO_ENTRY, NO_COMMAND].map((code) => ({
    caught: gaps.includes(`${CLI_REFERENCE}: ${code}`),
    code,
    file: CLI_REFERENCE,
    planted: true,
  }));
}

function refusalsReferenceCanaries(): readonly DocsCanary[] {
  const gaps = refusalsReferenceGaps({
    codes: refusalCodes,
    file: REFUSALS_REFERENCE,
    markdown: readFileSync(REFUSALS_REFERENCE, "utf8"),
  });
  return [NO_REFUSAL_ENTRY, NO_REFUSAL_CODE, MISPLACED_REFUSAL].map((code) => ({
    caught: gaps.includes(`${REFUSALS_REFERENCE}: ${code}`),
    code,
    file: REFUSALS_REFERENCE,
    planted: true,
  }));
}

function sdkReferenceCanaries(): readonly DocsCanary[] {
  const gaps = sdkReferenceGaps({
    calls: cookoutClientCalls(),
    exports: sdkExports(readFileSync("api/sdk.api.md", "utf8")),
    file: SDK_REFERENCE,
    markdown: readFileSync(SDK_REFERENCE, "utf8"),
  });
  return [SDK_NO_ENTRY, SDK_NO_EXPORT, SDK_NO_CALL].map((code) => ({
    caught: gaps.includes(`${SDK_REFERENCE}: ${code}`),
    code,
    file: SDK_REFERENCE,
    planted: true,
  }));
}

function exampleCanaries(): readonly DocsCanary[] {
  const failures = exampleFailures(examplesIn({ doc: EXAMPLES, markdown: readFileSync(EXAMPLES, "utf8") }));
  return [
    {
      caught: failures.some((failure) => failure.startsWith(`${EXAMPLES}:8: ${EXAMPLE_ERROR}: `)),
      code: EXAMPLE_ERROR,
      file: EXAMPLES,
      planted: true,
    },
  ];
}

function httpApiReferenceCanaries(): readonly DocsCanary[] {
  const gaps = httpApiGaps(HTTP_API_REFERENCE);
  return [NO_ROUTE_ENTRY, NO_ROUTE].map((code) => ({
    caught: gaps.includes(`${HTTP_API_REFERENCE}: ${code}`),
    code,
    file: HTTP_API_REFERENCE,
    planted: true,
  }));
}

function regionCanaries(): readonly DocsCanary[] {
  const blocks = regionBlocksIn({ doc: REGIONS, markdown: readFileSync(REGIONS, "utf8") });
  const failures = regionFailures({ blocks, read: sourceAt });
  return [
    {
      caught: failures.some((failure) => failure.startsWith(`${REGIONS}:6: ${REGION_DIFFERS} `)),
      code: REGION_DIFFERS,
      file: REGIONS,
      planted: true,
    },
  ];
}

function linkCanaries(): readonly DocsCanary[] {
  const links = linkFailures({ doc: README, terms: new Set() });
  return [
    {
      caught: links.some((failure) => failure.includes(" #no-such-heading ")),
      code: "broken anchor",
      file: README,
      planted: true,
    },
    {
      caught: links.some((failure) => failure.includes(" #planted-heading ")),
      code: "valid anchor",
      file: README,
      planted: false,
    },
  ];
}

function urlCanaries(): readonly DocsCanary[] {
  const readme = new Map([["README.md", readFileSync(README, "utf8")]]);
  const urls = urlFailures({ current: urlsIn(readme), listed: listedUrls(readFileSync(URLS, "utf8")) });
  return [
    {
      caught: urls.some((failure) => failure.includes(" README.md#dropped-heading left ")),
      code: "dropped URL",
      file: URLS,
      planted: true,
    },
  ];
}

function crossLinkCanaries(): readonly DocsCanary[] {
  const mentions = mentionFailures({
    file: CROSS_LINKS,
    markdown: readFileSync(CROSS_LINKS, "utf8"),
    targets: targetsOf(referenceKinds()),
  });
  const learns = learnLinkFailures({
    mentioned: true,
    names: ["cookout ack", "cookout whoami"],
    reference: { file: LEARN_LINKS, markdown: readFileSync(LEARN_LINKS, "utf8") },
  });
  return [
    {
      caught: mentions.some((failure) => failure.includes(UNLINKED)),
      code: UNLINKED,
      file: CROSS_LINKS,
      planted: true,
    },
    { caught: mentions.some((failure) => failure.includes(LINKED)), code: LINKED, file: CROSS_LINKS, planted: false },
    { caught: learns.includes(`${LEARN_LINKS}: ${NO_LEARN}`), code: NO_LEARN, file: LEARN_LINKS, planted: true },
    { caught: learns.some((failure) => failure.includes(LEARNS)), code: LEARNS, file: LEARN_LINKS, planted: false },
  ];
}

function docsCanaries(): readonly DocsCanary[] {
  return [
    ...cliReferenceCanaries(),
    ...httpApiReferenceCanaries(),
    ...refusalsReferenceCanaries(),
    ...sdkReferenceCanaries(),
    ...exampleCanaries(),
    ...regionCanaries(),
    ...linkCanaries(),
    ...urlCanaries(),
    ...crossLinkCanaries(),
  ];
}

export { docsCanaries };
