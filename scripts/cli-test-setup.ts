import { mkdir, mkdtemp, rm } from "node:fs/promises";
import type { TestProject } from "vitest/node";
import { build } from "tsdown";
import path from "node:path";

declare module "vitest" {
  interface ProvidedContext {
    cliBundle: CliBundle;
  }
}

interface CliBundle {
  readonly fakeWakeCommand: string;
  readonly main: string;
}

interface CliTestProject {
  readonly onTestsRerun: TestProject["onTestsRerun"];
  readonly provide: (key: "cliBundle", value: CliBundle) => void;
}

const BUNDLES = path.resolve("node_modules/.cache/cli-test-bundle");
const FIRST = 0;
const folders: string[] = [];

async function buildCli(folder: string): Promise<void> {
  await build({
    clean: true,
    config: false,
    dts: false,
    entry: { "fake-wake-command": "app/modules/testing/lib/server/fake-wake-command.ts", main: "app/main.ts" },
    fixedExtension: false,
    format: "esm",
    logLevel: "warn",
    outDir: folder,
    platform: "node",
    target: "node22.19",
  });
}

export async function setup(project: CliTestProject): Promise<void> {
  await mkdir(BUNDLES, { recursive: true });
  const folder = await mkdtemp(path.join(BUNDLES, "run-"));
  folders.push(folder);
  await buildCli(folder);
  project.provide("cliBundle", {
    fakeWakeCommand: path.join(folder, "fake-wake-command.js"),
    main: path.join(folder, "main.js"),
  });
  project.onTestsRerun(async () => {
    await buildCli(folder);
  });
}

export async function teardown(): Promise<void> {
  await Promise.all(
    folders.splice(FIRST).map(async (folder) => {
      await rm(folder, { force: true, recursive: true });
    }),
  );
}
