import { FAILED, PASSED, commit, git, hygiene, repo } from "./lib/hygiene-repo.ts";
import { expect, it } from "vitest";
import { spawnSync } from "node:child_process";

const MIGRATIONS = "app/modules/storage/lib/server/migrations.ts";
const POSTGRES_MIGRATIONS = "app/modules/storage/lib/server/postgres-migrations.ts";

function migrations(entries: readonly string[]): string {
  return `const migrations = [\n${entries.map((entry) => `  \`CREATE TABLE ${entry} (id TEXT) STRICT;\`,\n`).join("")}];\n`;
}

function postgresMigrations(entries: readonly string[]): string {
  const listed = entries.map((entry) => `  [\n    \`CREATE TABLE ${entry} (id text)\`,\n  ],\n`).join("");
  return `const postgresMigrations: readonly (readonly string[])[] = [\n${listed}];\n`;
}

function deployedTwice(): { readonly dir: string; readonly first: string } {
  const dir = repo();
  commit(dir, [MIGRATIONS, migrations(["a"])]);
  git(dir, "tag", "deploy/first");
  const first = git(dir, "rev-parse", "HEAD");
  commit(dir, [MIGRATIONS, migrations(["a", "b"])]);
  git(dir, "tag", "deploy/second");
  git(dir, "update-ref", "refs/remotes/origin/v1", "v1");
  return { dir, first };
}

it("passes a branch cut before the newest deploy that changed no migrations", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const { dir, first } = deployedTwice();
  git(dir, "checkout", "-q", "-b", "ticket-1", first);
  commit(dir, ["ticket.txt", "work\n"]);

  expect(hygiene(dir)).toStrictEqual({ status: PASSED, stderr: "" });
});

it("passes a branch that changes a shipped file and adds no changeset", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const { dir } = deployedTwice();
  git(dir, "checkout", "-q", "-b", "ticket-1");
  commit(dir, ["api/sdk.api.md", "first\n"]);

  expect(hygiene(dir)).toStrictEqual({ status: PASSED, stderr: "" });
});

it("refuses a branch that contains no deploy tag", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = repo();
  commit(dir, [MIGRATIONS, migrations(["a"])]);
  git(dir, "update-ref", "refs/remotes/origin/v1", "v1");
  commit(dir, ["ticket.txt", "work\n"]);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain("hygiene: found no deploy/* tag that HEAD contains");
});

it("refuses a migration inserted mid-list on a branch that contains the newest deploy", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const { dir } = deployedTwice();
  commit(dir, [MIGRATIONS, migrations(["a", "c", "b"])]);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(
    `hygiene: ${MIGRATIONS}: the migrations list must begin with deploy/second's, entry for entry, but index 1 (schema version 2) differs`,
  );
});

function postgresDeployed(): string {
  const { dir } = deployedTwice();
  commit(dir, [POSTGRES_MIGRATIONS, postgresMigrations(["a", "b"])]);
  git(dir, "tag", "deploy/third");
  return dir;
}

it("refuses a Postgres migration edited after the newest deploy", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = postgresDeployed();
  commit(dir, [POSTGRES_MIGRATIONS, postgresMigrations(["a", "edited"])]);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(
    `hygiene: ${POSTGRES_MIGRATIONS}: the migrations list must begin with deploy/third's, entry for entry, but index 1 (schema version 2) differs`,
  );
});

it("refuses Postgres migrations reordered after the newest deploy", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = postgresDeployed();
  commit(dir, [POSTGRES_MIGRATIONS, postgresMigrations(["b", "a"])]);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(`hygiene: ${POSTGRES_MIGRATIONS}: the migrations list must begin with deploy/third's`);
});

it("passes a Postgres migration appended after the newest deploy", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = postgresDeployed();
  commit(dir, [POSTGRES_MIGRATIONS, postgresMigrations(["a", "b", "c"])]);

  expect(hygiene(dir)).toStrictEqual({ status: PASSED, stderr: "" });
});

it("passes a Postgres list added after a deploy that had none", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const { dir } = deployedTwice();
  commit(dir, [POSTGRES_MIGRATIONS, postgresMigrations(["a"])]);

  expect(hygiene(dir)).toStrictEqual({ status: PASSED, stderr: "" });
});

function v1MovedOn(): string {
  const { dir } = deployedTwice();
  git(dir, "checkout", "-q", "-b", "ticket-1");
  commit(dir, [MIGRATIONS, migrations(["a", "b", "d"])]);
  git(dir, "checkout", "-q", "v1");
  commit(dir, [MIGRATIONS, migrations(["a", "b", "c"])]);
  git(dir, "update-ref", "refs/remotes/origin/v1", "v1");
  git(dir, "checkout", "-q", "ticket-1");
  return dir;
}

function mergeV1(dir: string, entries: readonly string[]): void {
  spawnSync("git", ["merge", "-q", "--no-edit", "origin/v1"], { cwd: dir, stdio: "ignore" });
  commit(dir, [MIGRATIONS, migrations(entries)]);
}

it("refuses a merge of v1 that puts v1's new migration after the branch's", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = v1MovedOn();
  mergeV1(dir, ["a", "b", "d", "c"]);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(
    `hygiene: ${MIGRATIONS}: the migrations list must begin with v1's, entry for entry, but index 2 (schema version 3) differs`,
  );
});

it("passes a merge of v1 that keeps v1's migrations first and the branch's after", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = v1MovedOn();
  mergeV1(dir, ["a", "b", "c", "d"]);

  expect(hygiene(dir)).toStrictEqual({ status: PASSED, stderr: "" });
});

const CONFIG = "app/modules/config/server.ts";
const SETTINGS = "docs/reference/settings.md";
function setting(summary: string, name = "COOKOUT_EXAMPLE"): string {
  return `### \`${name}\`\n\nDefault \`false\`. ${summary}\n\n`;
}

function readsOneSetting(page: string): string {
  const { dir } = deployedTwice();
  commit(
    dir,
    [CONFIG, 'export const example = env["COOKOUT_EXAMPLE"];\n'],
    [".env.example", "COOKOUT_EXAMPLE=false\n"],
    [SETTINGS, `# Settings\n\n## The server\n\n${page}`],
  );
  return dir;
}

it("passes a settings page with one entry for each setting config reads", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = readsOneSetting(setting("Once."));

  expect(hygiene(dir)).toStrictEqual({ status: PASSED, stderr: "" });
});

it("refuses a settings page with two entries for one setting", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = readsOneSetting(`${setting("Once.")}${setting("Again.")}`);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(
    `${SETTINGS} has 2 entries for COOKOUT_EXAMPLE; keep one, so the page says each setting once.`,
  );
});

it("refuses a settings page with no entry for a setting config reads", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = readsOneSetting("Nothing yet.\n");
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(
    `config reads COOKOUT_EXAMPLE, but ${SETTINGS} has no entry for it, such as "### \`COOKOUT_EXAMPLE\`".`,
  );
});

it("refuses a settings page with an entry for a setting config never reads", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const dir = readsOneSetting(`${setting("Once.")}${setting("Gone.", "COOKOUT_GONE")}`);
  const run = hygiene(dir);

  expect(run.status).toBe(FAILED);
  expect(run.stderr).toContain(`${SETTINGS} has an entry for COOKOUT_GONE, but config never reads it.`);
});
