import { expect, it } from "vitest";
import { field, parseJson, text } from "../lib/json.ts";
import { readFileSync } from "node:fs";
import { withDockerfileVersion } from "../lib/dockerfile-version.ts";

const dockerfile = readFileSync("Dockerfile", "utf8");
const manifest = parseJson(readFileSync("package.json", "utf8"));
const version = text(field(manifest, "version")) ?? "";

it("the Dockerfile installs the version package.json names", { timeout: 10_000 }, () => {
  expect.hasAssertions();
  expect(withDockerfileVersion({ dockerfile, version })).toStrictEqual({ ok: true, value: dockerfile });
});

it("moving the Dockerfile to a new version changes only its version line", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const moved = dockerfile.replace(`ARG COOKOUT_VERSION=${version}\n`, "ARG COOKOUT_VERSION=9.8.7\n");

  expect(moved).not.toBe(dockerfile);
  expect(withDockerfileVersion({ dockerfile, version: "9.8.7" })).toStrictEqual({ ok: true, value: moved });
});

it("a Dockerfile with no version line can't be moved", { timeout: 10_000 }, () => {
  expect.hasAssertions();
  expect(withDockerfileVersion({ dockerfile: "FROM node:22-slim\n", version: "9.8.7" })).toStrictEqual({
    ok: false,
    reason: "the Dockerfile has no `ARG COOKOUT_VERSION=<version>` line",
  });
});
