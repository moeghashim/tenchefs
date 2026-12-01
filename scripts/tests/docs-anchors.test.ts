import { expect, it } from "vitest";
import { anchorsIn } from "../lib/docs-anchors.ts";

it("slugs headings by GitHub's rule", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const page = [
    "## Deploy a board",
    "## What's `cookout join` for?",
    "## Fly.io & Render",
    "## The [skill](skills/cookout/SKILL.md) and **you**",
    "## snake_case names",
  ].join("\n");

  expect([...anchorsIn(page)]).toStrictEqual([
    "deploy-a-board",
    "whats-cookout-join-for",
    "flyio--render",
    "the-skill-and-you",
    "snake_case-names",
  ]);
});

it("lists a page's heading anchors, numbering repeats and skipping code fences", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const page = [
    "---",
    "name: cookout",
    "---",
    "# The cookout",
    "## Setup ##",
    "```sh",
    "# not a heading",
    "```",
    "## Setup",
    "####### too deep",
    "#nospace",
  ].join("\n");

  expect([...anchorsIn(page)]).toStrictEqual(["the-cookout", "setup", "setup-1"]);
});

it("counts an <a name> alias as an anchor", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const page = ['<a name="old-heading"></a>', "## New heading", '<a id="other"></a>'].join("\n");

  expect([...anchorsIn(page)].toSorted()).toStrictEqual(["new-heading", "old-heading", "other"]);
});
