import { expect, it } from "vitest";
import { setup, teardown } from "../cli-test-setup.ts";
import { existsSync } from "node:fs";

it("each test run bundles the CLI and the fake wake command into a folder of its own, removed at the end", {
  timeout: 30_000,
}, async () => {
  expect.hasAssertions();

  const provided: { readonly fakeWakeCommand: string; readonly main: string }[] = [];
  const rebuilds: unknown[] = [];
  const project = {
    onTestsRerun: (rebuild: unknown): void => {
      rebuilds.push(rebuild);
    },
    provide: (_key: "cliBundle", value: { readonly fakeWakeCommand: string; readonly main: string }): void => {
      provided.push(value);
    },
  };
  await setup(project);
  await setup(project);
  const bundles = provided.flatMap(({ fakeWakeCommand, main }) => [fakeWakeCommand, main]);
  const built = bundles.filter((file) => existsSync(file));
  await teardown();

  expect({
    built: built.length,
    distinct: new Set(bundles).size,
    left: bundles.filter((file) => existsSync(file)),
    rebuilds: rebuilds.length,
  }).toStrictEqual({ built: 4, distinct: 4, left: [], rebuilds: 2 });
});
