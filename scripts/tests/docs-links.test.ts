import { expect, it } from "vitest";
import { linkFailures } from "../lib/docs-links.ts";

const PAGE = "lint/canary/docs/README.md";

it("names a link whose anchor is no heading on the page, and passes one that is", { timeout: 1000 }, () => {
  expect.hasAssertions();

  expect(linkFailures({ doc: PAGE, terms: new Set() })).toStrictEqual([
    `${PAGE}: #no-such-heading names no heading or <a name> alias in ${PAGE}`,
  ]);
});
