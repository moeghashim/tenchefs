import { SETTINGS_PAGE, configReads } from "./settings-reference.ts";
import { cliReferenceGaps, cliVerbs } from "./cli-reference.ts";
import { cookoutSyntax, routeNames } from "../../app/modules/cli/server.ts";
import { learnLinkFailures, mentionFailures, targetsOf } from "./docs-cross-links.ts";
import { refusalCodes, refusalsReferenceGaps } from "./refusals-reference.ts";
import { sdkExports, sdkReferenceGaps } from "./sdk-reference.ts";
import type { Kind } from "./docs-cross-links.ts";
import { cookoutClientCalls } from "./sdk-calls.ts";
import { httpApiReferenceGaps } from "./http-api-reference.ts";
import { readFileSync } from "node:fs";

const CLI_REFERENCE = "docs/reference/cli.md";
const HTTP_API_REFERENCE = "docs/reference/http-api.md";
const REFUSALS_REFERENCE = "docs/reference/refusals.md";
const SDK_REFERENCE = "docs/reference/sdk.md";
const SDK_REPORT = "api/sdk.api.md";

function cliGaps(file: string): readonly string[] {
  return cliReferenceGaps({ file, markdown: readFileSync(file, "utf8"), root: cookoutSyntax });
}

function httpApiGaps(file: string): readonly string[] {
  return httpApiReferenceGaps({ file, markdown: readFileSync(file, "utf8"), routes: routeNames });
}

function referenceGaps(): readonly string[] {
  return [
    ...cliGaps(CLI_REFERENCE),
    ...httpApiGaps(HTTP_API_REFERENCE),
    ...refusalsReferenceGaps({
      codes: refusalCodes,
      file: REFUSALS_REFERENCE,
      markdown: readFileSync(REFUSALS_REFERENCE, "utf8"),
    }),
    ...sdkReferenceGaps({
      calls: cookoutClientCalls(),
      exports: sdkExports(readFileSync(SDK_REPORT, "utf8")),
      file: SDK_REFERENCE,
      markdown: readFileSync(SDK_REFERENCE, "utf8"),
    }),
  ];
}

function kind(file: string, names: readonly string[], mentioned = true): Kind {
  return { mentioned, names, reference: { file, markdown: readFileSync(file, "utf8") } };
}

function referenceKinds(): readonly Kind[] {
  const { cli, sdk, server } = refusalCodes;
  return [
    kind(CLI_REFERENCE, cliVerbs(cookoutSyntax)),
    kind(
      HTTP_API_REFERENCE,
      routeNames.map((route) => `${route.method} ${route.path}`),
    ),
    kind(SETTINGS_PAGE, [...configReads()]),
    kind(REFUSALS_REFERENCE, [...server, ...cli, ...sdk]),
    kind(SDK_REFERENCE, sdkExports(readFileSync(SDK_REPORT, "utf8"))),
    kind(SDK_REFERENCE, cookoutClientCalls(), false),
  ];
}

function crossLinkFailures(docs: readonly string[]): readonly string[] {
  const kinds = referenceKinds();
  const targets = targetsOf(kinds);
  return [
    ...docs.flatMap((file) => mentionFailures({ file, markdown: readFileSync(file, "utf8"), targets })),
    ...kinds.flatMap((reference) => learnLinkFailures(reference)),
  ];
}

export { cliGaps, crossLinkFailures, httpApiGaps, referenceGaps, referenceKinds };
