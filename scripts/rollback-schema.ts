import { MIGRATION_FILES, MIGRATION_LISTS, ONLY_SHIPPED } from "./lib/migration-lists.ts";
import { existsSync, readFileSync } from "node:fs";
import { rollbackSchemaRefusal } from "./lib/rollback-schema.ts";
import { spawnSync } from "node:child_process";

const SUCCESS = 0;
const GIT_OUTPUT = { encoding: "utf8" } as const;

function git(args: readonly string[]): string {
  const run = spawnSync("git", args, GIT_OUTPUT);
  if (run.status !== SUCCESS) {
    return "";
  }
  return run.stdout;
}

function deployingList(file: string): string {
  if (!existsSync(file)) {
    return "";
  }
  return readFileSync(file, "utf8");
}

function previousFiles(tag: string): string {
  if (git(["ls-tree", "--name-only", tag, "--", MIGRATION_FILES]) === "") {
    return ONLY_SHIPPED;
  }
  return git(["show", `${tag}:${MIGRATION_FILES}`]);
}

function refusal(): string {
  const tag =
    git(["tag", "--list", "deploy/*", "--merged", "HEAD", "--sort=-creatordate"])
      .split("\n")
      .find((line) => line !== "") ?? "";
  if (tag === "") {
    return "found no deploy/* tag that this commit contains, so can't tell the previous image's schema version";
  }
  const lists = MIGRATION_LISTS.map((file) => ({
    deploying: deployingList(file),
    file,
    previous: git(["show", `${tag}:${file}`]),
  }));
  const files = { deploying: deployingList(MIGRATION_FILES), file: MIGRATION_FILES, previous: previousFiles(tag) };
  const reason = rollbackSchemaRefusal([...lists, files]);
  if (reason === "") {
    return "";
  }
  return `${reason} (previous image's commit: ${tag})`;
}

const reason = refusal();
if (reason !== "") {
  console.log(reason);
  process.exitCode = 1;
}
