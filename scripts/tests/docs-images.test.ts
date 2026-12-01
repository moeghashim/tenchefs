import { expect, it } from "vitest";
import { imageFailures } from "../lib/docs-images.ts";

const PAGE = "docs/learn/channels-and-threads.md";
const SHOT = "docs/learn/images/learn-thread.png";

function existing(...paths: readonly string[]): (path: string) => boolean {
  return (path) => paths.includes(path);
}

it("passes a referenced image that exists, is under docs/learn/images and is named after a Learn screen", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  expect(
    imageFailures({
      docs: new Map([[PAGE, "![The thread panel](images/learn-thread.png)"]]),
      exists: existing(SHOT),
      images: [SHOT],
      screens: ["learn-thread"],
    }),
  ).toStrictEqual([]);
});

it("names an image a doc references that doesn't exist, by markdown or by an img tag", { timeout: 1000 }, () => {
  expect.hasAssertions();

  expect(
    imageFailures({
      docs: new Map([
        [PAGE, '![Gone](images/gone.png)\n<img src="images/also-gone.png" alt="Also gone">'],
        ["README.md", "![Logo](https://example.com/logo.png)"],
      ]),
      exists: existing(),
      images: [],
      screens: [],
    }),
  ).toStrictEqual([
    `${PAGE}: image images/gone.png doesn't exist`,
    `${PAGE}: image images/also-gone.png doesn't exist`,
  ]);
});

it("names a Learn image no doc references, and one no named screen produces", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const stray = "docs/learn/images/stray.png";

  expect(
    imageFailures({
      docs: new Map([[PAGE, "No images here."]]),
      exists: existing(SHOT, stray),
      images: [SHOT, stray],
      screens: ["learn-thread"],
    }),
  ).toStrictEqual([
    `${SHOT}: no doc references it`,
    `${stray}: no doc references it`,
    `${stray}: no named screen produces it; add a Learn screen named stray to scripts/lib/screens.ts`,
  ]);
});

it("counts a reference from a doc in another folder, resolved against that doc", { timeout: 1000 }, () => {
  expect.hasAssertions();

  expect(
    imageFailures({
      docs: new Map([["docs/learn.md", "![The thread panel](learn/images/learn-thread.png)"]]),
      exists: existing(SHOT),
      images: [SHOT],
      screens: ["learn-thread"],
    }),
  ).toStrictEqual([]);
});
