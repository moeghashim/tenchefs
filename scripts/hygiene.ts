import { MIGRATION_FILES, MIGRATION_LISTS } from "./lib/migration-lists.ts";
import { SETTINGS_PAGE, configReads, settingsReferenceFindings } from "./lib/settings-reference.ts";
import { existsSync, readFileSync } from "node:fs";
import { migrationFilesListed, migrationsAddedToClosedList, migrationsInserted } from "./lib/migrations-append-only.ts";
import type { Sources } from "./lib/migrations-append-only.ts";
import type { SpawnSyncReturns } from "node:child_process";
import { mixedLocalActions } from "./lib/workflow-actions.ts";
import { spawnSync } from "node:child_process";
import { testResultsUploadFindings } from "./lib/test-results-uploads.ts";

const SELF = "scripts/hygiene.ts";
const WIKI = "personal-wiki";

const GIT_OUTPUT = { encoding: "utf8", maxBuffer: 1 << 26 } as const;

const failed = (run: SpawnSyncReturns<string>) => run.error !== undefined || run.status === null || run.status > 1;

const git = (args: readonly string[]) => {
  const run = spawnSync("git", args, GIT_OUTPUT);
  if (failed(run)) {
    console.error(`hygiene: git ${args.join(" ")} failed: ${run.stderr}`);
    process.exit(1);
  }
  return run.stdout.split("\n").filter((line) => line.length > 0);
};

const gitlinks = () =>
  git(["ls-files", "-s"])
    .filter((line) => line.startsWith("160000 "))
    .map((line) => `${line.split("\t")[1] ?? line} is a gitlink (a nested repo or worktree). Unstage it.`);

const workspaceFile = () =>
  existsSync("pnpm-workspace.yaml") && git(["ls-files", "pnpm-workspace.yaml"]).length > 0
    ? []
    : ["pnpm-workspace.yaml is missing from the repo root. Without it, pnpm in a worktree writes to another checkout."];

const exampleLines = () =>
  new Set(
    readFileSync(".env.example", "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"))
      .map((line) => line.split("=")[0] ?? line),
  );

const envExample = () => {
  if (!existsSync(".env.example")) {
    return [".env.example is missing."];
  }
  const read = configReads();
  const listed = exampleLines();
  return [
    ...[...read]
      .filter((name) => !listed.has(name))
      .map((name) => `config reads ${name}, but .env.example has no line for it.`),
    ...[...listed]
      .filter((name) => !read.has(name))
      .map((name) => `.env.example lists ${name}, but config never reads it.`),
  ];
};

function settingsPage(): readonly string[] {
  if (!existsSync(SETTINGS_PAGE)) {
    return [`${SETTINGS_PAGE} is missing.`];
  }
  return settingsReferenceFindings({
    page: readFileSync(SETTINGS_PAGE, "utf8"),
    path: SETTINGS_PAGE,
    reads: configReads(),
  });
}

const wikiCitations = () =>
  git(["grep", "-l", "-F", WIKI, "--", ".", `:!${SELF}`]).map(
    (file) => `${file} names the ${WIKI}. Cite a GitHub issue or PR instead.`,
  );

function comparedBase(): string {
  const [mergeBase = ""] = git(["merge-base", "HEAD", "origin/v1"]);
  const [head = ""] = git(["rev-parse", "HEAD"]);
  if (mergeBase === head) {
    return "HEAD~";
  }
  return mergeBase;
}

function headList(file: string): string {
  if (!existsSync(file)) {
    return "";
  }
  return readFileSync(file, "utf8");
}

function inTree(ref: string, file: string): boolean {
  return git(["ls-tree", "--name-only", ref, "--", file]).includes(file);
}

interface Base {
  readonly name: string;
  readonly ref: string;
}

type Compare = (sources: Sources) => readonly string[];

function comparedSince({ name, ref }: Base, file: string, compare: Compare): readonly string[] {
  if (!inTree(ref, file)) {
    return [];
  }
  const shown = spawnSync("git", ["show", `${ref}:${file}`], GIT_OUTPUT);
  if (failed(shown)) {
    return [`git show ${ref}:${file} failed: ${shown.stderr}`];
  }
  return compare({ base: shown.stdout, baseName: name, file, head: headList(file) });
}

function migrationFileEdited({ base, baseName, file, head }: Sources): readonly string[] {
  if (base === head) {
    return [];
  }
  return [
    `${file}: this migration is in ${baseName}'s list, so it can't change: a database that already ran it never runs it again. Put the change in a new migration.`,
  ];
}

function migrationFilesSince(base: Base): readonly string[] {
  if (!inTree(base.ref, MIGRATION_FILES)) {
    return [];
  }
  const closed = MIGRATION_LISTS.flatMap((file) => comparedSince(base, file, migrationsAddedToClosedList));
  const listed = migrationFilesListed(git(["show", `${base.ref}:${MIGRATION_FILES}`]).join("\n"));
  return [
    ...closed,
    ...comparedSince(base, MIGRATION_FILES, migrationsInserted),
    ...listed.flatMap((file) => comparedSince(base, file, migrationFileEdited)),
  ];
}

function migrationsSince(base: Base): readonly string[] {
  return [
    ...MIGRATION_LISTS.flatMap((file) => comparedSince(base, file, migrationsInserted)),
    ...migrationFilesSince(base),
  ];
}

function deployedMigrations(): readonly string[] {
  const [tag = ""] = git(["tag", "--list", "deploy/*", "--merged", "HEAD", "--sort=-creatordate"]);
  if (tag === "") {
    return [
      "found no deploy/* tag that HEAD contains, so can't check the migrations list against production's. Run git fetch --tags; the Deploy workflow tags each deployed commit deploy/<short-sha>.",
    ];
  }
  return migrationsSince({ name: tag, ref: tag });
}

function v1Migrations(): readonly string[] {
  const ref = comparedBase();
  if (ref === "") {
    return [];
  }
  return migrationsSince({ name: "v1", ref });
}

function workflowFiles(): readonly { readonly path: string; readonly text: string }[] {
  return git(["ls-files", ".github/workflows/*.yml"]).map((file) => ({ path: file, text: readFileSync(file, "utf8") }));
}

function workflowActions(): readonly string[] {
  return mixedLocalActions(workflowFiles());
}

function testResultsUploads(): readonly string[] {
  return testResultsUploadFindings(workflowFiles());
}

const failures = [
  ...gitlinks(),
  ...workspaceFile(),
  ...envExample(),
  ...settingsPage(),
  ...wikiCitations(),
  ...deployedMigrations(),
  ...v1Migrations(),
  ...workflowActions(),
  ...testResultsUploads(),
];
for (const failure of failures) {
  console.error(`hygiene: ${failure}`);
}
process.exitCode = failures.length > 0 ? 1 : 0;
