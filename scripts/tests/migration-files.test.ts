import { FAILED, PASSED, commit, git, hygiene, repo } from "./lib/hygiene-repo.ts";
import { expect, it } from "vitest";
import path from "node:path";
import { spawnSync } from "node:child_process";

const STORAGE = "app/modules/storage/lib/server";
const SHIPPED = `${STORAGE}/migrations.ts`;
const SHIPPED_POSTGRES = `${STORAGE}/postgres-migrations.ts`;
const FILES = `${STORAGE}/migration-list.ts`;
const STARS = `${STORAGE}/migrations/stars.ts`;
const PINS = `${STORAGE}/migrations/pins.ts`;
const ROLLBACK = path.resolve("scripts/rollback-schema.ts");

function shipped(...entries: readonly string[]): string {
  return `const migrations = [\n${entries.map((entry) => `  "${entry}",\n`).join("")}];\n`;
}

function files(...names: readonly string[]): string {
  const entries = ["shipped-migrations", ...names].map((name) => `  () => import("./${name}.ts"),\n`).join("");
  return `const migrationFiles: readonly (() => Promise<MigrationFile>)[] = [\n${entries}];\n`;
}

function beforeMigrationFiles(): string {
  const dir = repo();
  commit(dir, [SHIPPED, shipped("a")], [SHIPPED_POSTGRES, shipped("a")]);
  git(dir, "tag", "deploy/first");
  git(dir, "update-ref", "refs/remotes/origin/v1", "v1");
  return dir;
}

function starsDeployed(): string {
  const dir = beforeMigrationFiles();
  commit(dir, [FILES, files("migrations/stars")], [STARS, "stars\n"]);
  git(dir, "tag", "deploy/second");
  git(dir, "update-ref", "refs/remotes/origin/v1", "v1");
  git(dir, "checkout", "-q", "-b", "ticket-1");
  return dir;
}

function rollback(dir: string): { readonly status: number | null; readonly stdout: string } {
  const { status, stdout } = spawnSync("node", [ROLLBACK], { cwd: dir, encoding: "utf8" });
  return { status, stdout };
}

it("passes a new migration added as one file and one entry at the end of the list", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = starsDeployed();
  commit(dir, [FILES, files("migrations/stars", "migrations/pins")], [PINS, "pins\n"]);

  expect(hygiene(dir)).toStrictEqual({ status: PASSED, stderr: "" });
});

it("refuses a migration file listed before one already deployed", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = starsDeployed();
  commit(dir, [FILES, files("migrations/pins", "migrations/stars")], [PINS, "pins\n"]);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(`hygiene: ${FILES}: the migrations list must begin with deploy/second's`);
});

it("refuses an edit to a migration file already deployed", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = starsDeployed();
  commit(dir, [STARS, "stars, edited\n"]);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(`hygiene: ${STARS}: this migration is in deploy/second's list, so it can't change`);
});

it("refuses a migration added to the closed list of shipped ones", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = starsDeployed();
  commit(dir, [SHIPPED_POSTGRES, shipped("a", "b")]);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(`hygiene: ${SHIPPED_POSTGRES}: this list of shipped migrations is closed`);
});

it("rolls back past the deploy that began migration files, when it added no migration", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = beforeMigrationFiles();
  commit(dir, [FILES, files()]);

  expect(rollback(dir)).toStrictEqual({ status: PASSED, stdout: "" });
});

it("gives no rollback when the deploy carried a migration file", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = starsDeployed();
  commit(dir, [FILES, files("migrations/stars", "migrations/pins")], [PINS, "pins\n"]);

  expect(rollback(dir)).toStrictEqual({
    status: FAILED,
    stdout: `${FILES}: the deploy lists 3 migration files, and the previous image has 2 of them (previous image's commit: deploy/second)\n`,
  });
});
