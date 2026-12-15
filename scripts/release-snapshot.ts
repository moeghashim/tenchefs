import type { Outcome, Run } from "./lib/tools.ts";
import { field, parseJson, text } from "./lib/json.ts";
import { fail } from "./lib/tools.ts";
import { readFileSync } from "node:fs";
import { snapshotPlan } from "./lib/release-publish.ts";
import { spawnSync } from "node:child_process";

const SCRIPT = "release-snapshot";
const TIMEOUT_MS = 60_000;
const EXIT_SUCCESS = 0;

function npm(args: readonly string[]): Outcome<Run> {
  const ran = spawnSync("npm", args, { encoding: "utf8", timeout: TIMEOUT_MS });
  if (ran.error instanceof Error) {
    return { ok: false, reason: `npm ${args.join(" ")} could not run: ${ran.error.message}` };
  }
  return { ok: true, value: { status: ran.status, stderr: ran.stderr, stdout: ran.stdout } };
}

const head = spawnSync("env", ["TZ=UTC", "git", "log", "-1", "--date=format-local:%Y%m%d%H%M%S", "--format=%H %cd"], {
  encoding: "utf8",
});
if (head.status !== EXIT_SUCCESS) {
  fail(SCRIPT, `git log could not read HEAD: ${head.stderr.trim()}`);
}
const [sha = "", stamp = ""] = head.stdout.trim().split(" ");
const manifest = parseJson(readFileSync("package.json", "utf8"));
const version = text(field(manifest, "version")) ?? fail(SCRIPT, "package.json has no version");
const planned = snapshotPlan({
  ci: process.argv.includes("--ci"),
  gated: process.argv.includes("--gated"),
  npm,
  sha,
  stamp,
  version,
});
if (planned.ok) {
  console.error(`${SCRIPT}: ${planned.value.line}`);
  console.log(`publish=${String(planned.value.publish)}`);
  console.log(`version=${planned.value.version}`);
} else {
  fail(SCRIPT, planned.reason);
}
