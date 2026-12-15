import type { Outcome, Run } from "../lib/tools.ts";
import { expect, it } from "vitest";
import { releasePlan, snapshotPlan } from "../lib/release-publish.ts";
import { readFileSync } from "node:fs";

const RELEASE_YML = ".github/workflows/release.yml";
const VERSION = "0.23.6";
const SHA = "7677c30a1b2c3d4e5f60718293a4b5c6d7e8f901";
const STAMP = "20261215124400";
const SNAPSHOT = "0.23.7-next-20261215124400-7677c30a1b2c";
const UNPUBLISHED: Run = { status: 1, stderr: "npm error code E404\n", stdout: "" };
const STEP = "      - name: ";
const ORDER = [
  "Publish to npm",
  "Decide the next snapshot",
  "Publish the next snapshot to npm",
  "Open or update the Version Packages pull request",
];
const ORDERED = new Set(ORDER);
const NOT_FOUND = -1;
const BEFORE = -1;
const AFTER = 1;
const SAME = 0;
const FULL_SHA = 40;
interface Precedence {
  readonly numbers: readonly number[];
  readonly prerelease: string;
}

function npmAnswering(run: Run): (args: readonly string[]) => Outcome<Run> {
  return () => ({ ok: true, value: run });
}

const GATED = {
  ci: true,
  gated: true,
  npm: npmAnswering(UNPUBLISHED),
  sha: SHA,
  stamp: STAMP,
  version: VERSION,
};

function snapshotOf(stamp: string, sha: string, version: string): string {
  const planned = snapshotPlan({ ...GATED, gated: false, sha, stamp, version });
  if (planned.ok) {
    return planned.value.version;
  }
  return planned.reason;
}

function precedenceOf(version: string): Precedence {
  const [core = "", ...rest] = version.split("-");
  return { numbers: core.split(".").map(Number), prerelease: rest.join("-") };
}

function byNumbers(left: Precedence, right: Precedence): number {
  const index = left.numbers.findIndex((part, at) => part !== right.numbers[at]);
  if (index === NOT_FOUND) {
    return SAME;
  }
  return Math.sign(Number(left.numbers[index]) - Number(right.numbers[index]));
}

function byPrerelease(left: string, right: string): number {
  if (left === "" || right === "") {
    return Number(left === "") - Number(right === "");
  }
  return Number(left > right) - Number(left < right);
}

function releaseJob(workflow: string): string {
  return workflow.slice(workflow.indexOf("\n  release:\n"));
}

function precedence(left: string, right: string): number {
  const [first, second] = [precedenceOf(left), precedenceOf(right)];
  const numbers = byNumbers(first, second);
  if (numbers !== SAME) {
    return numbers;
  }
  return byPrerelease(first.prerelease, second.prerelease);
}

it("a gated move of main publishes the commit as a next snapshot of the next patch", { timeout: 10_000 }, () => {
  expect.hasAssertions();
  expect(snapshotPlan(GATED)).toStrictEqual({
    ok: true,
    value: {
      line: `publish @ai-hero/cookout@${SNAPSHOT} to npm under the dist-tag next`,
      publish: true,
      version: SNAPSHOT,
    },
  });
});

it("a move of main without the gate publishes no snapshot and asks npm nothing", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const asked: string[] = [];
  const outcome = snapshotPlan({
    ...GATED,
    gated: false,
    npm: (args) => {
      asked.push(args.join(" "));
      return { ok: true, value: UNPUBLISHED };
    },
  });

  expect({ asked, outcome }).toStrictEqual({
    asked: [],
    outcome: {
      ok: true,
      value: { line: "publish no next snapshot: main moved without the gate", publish: false, version: SNAPSHOT },
    },
  });
});

it("never publishes a snapshot outside CI, but still names it", { timeout: 10_000 }, () => {
  expect.hasAssertions();
  expect(snapshotPlan({ ...GATED, ci: false })).toStrictEqual({
    ok: true,
    value: {
      line: `publish nothing to npm: @ai-hero/cookout@${SNAPSHOT} isn't there, but only CI publishes`,
      publish: false,
      version: SNAPSHOT,
    },
  });
});

it("a rerun on the same commit publishes its snapshot only once", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const asked: string[] = [];
  const outcome = snapshotPlan({
    ...GATED,
    npm: (args) => {
      asked.push(args.join(" "));
      return { ok: true, value: { status: 0, stderr: "", stdout: `${SNAPSHOT}\n` } };
    },
  });

  expect({ asked, outcome }).toStrictEqual({
    asked: [`view @ai-hero/cookout@${SNAPSHOT} version`],
    outcome: {
      ok: true,
      value: {
        line: `publish nothing to npm: @ai-hero/cookout@${SNAPSHOT} is already there`,
        publish: false,
        version: SNAPSHOT,
      },
    },
  });
});

it("a snapshot sorts above the current version and in time order below the next patch's snapshots", {
  timeout: 10_000,
}, () => {
  expect.hasAssertions();

  const earlier = snapshotOf("20261215090507", "f".repeat(FULL_SHA), VERSION);
  const later = snapshotOf(STAMP, "0".repeat(FULL_SHA), VERSION);
  const nextPatch = snapshotOf("20261214000000", SHA, "0.23.7");

  expect({
    aboveCurrent: precedence(earlier, VERSION),
    belowTheNextPatchRelease: precedence(later, "0.23.7"),
    belowTheNextPatchSnapshot: precedence(later, nextPatch),
    earlier,
    inTimeOrder: precedence(earlier, later),
  }).toStrictEqual({
    aboveCurrent: AFTER,
    belowTheNextPatchRelease: BEFORE,
    belowTheNextPatchSnapshot: BEFORE,
    earlier: "0.23.7-next-20261215090507-ffffffffffff",
    inTimeOrder: BEFORE,
  });
});

it("fails rather than guess a snapshot from a version or a commit time it can't read", { timeout: 10_000 }, () => {
  expect.hasAssertions();
  expect([snapshotPlan({ ...GATED, version: "0.24.0-beta.1" }), snapshotPlan({ ...GATED, stamp: "" })]).toStrictEqual([
    { ok: false, reason: "package.json's version 0.24.0-beta.1 isn't major.minor.patch" },
    { ok: false, reason: "the commit time  isn't YYYYMMDDHHMMSS in UTC" },
  ]);
});

it("latest publishing is unchanged beside the snapshot", { timeout: 10_000 }, () => {
  expect.hasAssertions();
  expect(releasePlan({ ci: true, npm: npmAnswering(UNPUBLISHED), pending: [], version: VERSION })).toMatchObject({
    ok: true,
    value: { lines: ["publish @ai-hero/cookout@0.23.6 to npm", expect.any(String)], publish: true },
  });
});

it("the release job publishes the snapshot after latest and puts package.json back before Version Packages", {
  timeout: 10_000,
}, () => {
  expect.hasAssertions();

  const workflow = readFileSync(RELEASE_YML, "utf8");
  const steps = workflow
    .split("\n")
    .filter((line) => line.startsWith(STEP))
    .map((line) => line.slice(STEP.length));
  const release = releaseJob(workflow);

  expect({
    decides: release.includes("run: node scripts/release-snapshot.ts --ci "),
    dryRunNamesIt: workflow.includes("would publish @ai-hero/cookout@$snapshot to npm under the dist-tag next"),
    gatedFromChoose: release.includes(`needs.choose.outputs.go == 'true' && '--gated' || '' }} >> "$GITHUB_OUTPUT"\n`),
    onlyWhenGated: release.includes("needs.choose.outputs.go == 'true' }}\n    runs-on: ubuntu-latest\n"),
    order: steps.filter((name) => ORDERED.has(name)),
    publishes: release.includes("pnpm publish --tag next --no-git-checks\n          git checkout -- package.json\n"),
  }).toStrictEqual({
    decides: true,
    dryRunNamesIt: true,
    gatedFromChoose: true,
    onlyWhenGated: true,
    order: ORDER,
    publishes: true,
  });
});
