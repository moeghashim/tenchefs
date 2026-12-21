/**
 * The `releases` module: Release tracks (GLOSSARY.md) and the versions npm publishes on them, shared by the server, the
 * SDK, the web and the CLI. A version is `major.minor.patch`, with, for a `next` snapshot, a prerelease after `-` that
 * names its time and commit, as `0.23.7-next-20261215124400-7677c30a1b2c` (ADR 0197). `isNewerVersion` orders two
 * versions, `whatsNewLink` names where a version's changes are read, and `updateCommand` the command that installs it
 * (mattpocock/cookout#1263, ADR 0202).
 */
import type { ReleaseTrack, UpdateFailure } from "../presence/index.ts";

const REPOSITORY = "https://github.com/mattpocock/cookout";
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.\-]+)?$/v;
const SHA = /^[0-9a-f]{7,40}$/v;
const EQUAL = 0;
const NO_PRERELEASE = "";

interface ParsedVersion {
  readonly release: readonly number[];
  readonly prerelease: string;
}

interface Versions {
  readonly candidate: string;
  readonly current: string;
}

interface WhatsNew {
  readonly version: string;
  readonly running: string;
  readonly track: ReleaseTrack;
}

interface Available {
  readonly version: string;
  readonly running: string;
}

function parsed(version: string): ParsedVersion | null {
  if (!VERSION.test(version)) {
    return null;
  }
  const [release, ...prerelease] = version.split("-");
  return { prerelease: prerelease.join("-"), release: String(release).split(".").map(Number) };
}

function releaseOrder(left: readonly number[], right: readonly number[]): number {
  const differences = left.map((part, index) => Math.sign(part - Number(right[index])));
  return differences.find((difference) => difference !== EQUAL) ?? EQUAL;
}

function prereleaseOrder(left: string, right: string): number {
  if (left === NO_PRERELEASE || right === NO_PRERELEASE) {
    return Math.sign(Number(left === NO_PRERELEASE) - Number(right === NO_PRERELEASE));
  }
  return left.localeCompare(right, "en");
}

function versionOrder(left: ParsedVersion, right: ParsedVersion): number {
  const release = releaseOrder(left.release, right.release);
  if (release !== EQUAL) {
    return release;
  }
  return prereleaseOrder(left.prerelease, right.prerelease);
}

function shaOf(version: string): string {
  const [, ...prerelease] = version.split("-");
  return prerelease.findLast((part) => SHA.test(part)) ?? "";
}

/** Every Release track, `latest` first. */
export const releaseTracks = ["latest", "next"] as const satisfies readonly ReleaseTrack[];

/** The npm package every Release track publishes. */
export const releasePackage = "@ai-hero/cookout";

/** Why an admin on Postgres takes their own backup before updating (Q132, board msg 14179). */
export const postgresBackupWarning =
  "This board keeps its data in Postgres, which it can't back up: take your own backup of the database first.";

/**
 * Whether `candidate` is a newer version than `current`: the higher `major.minor.patch`, and for the same one, a
 * release above its snapshots and a later snapshot above an earlier one, as their prereleases start with their time.
 * A version that isn't `major.minor.patch` is never newer, and nothing is newer than one.
 * @param versions - The version a Release track names, and the version that runs.
 * @param versions.candidate - The version a Release track names.
 * @param versions.current - The version that runs.
 * @returns True when `candidate` comes after `current`.
 */
export function isNewerVersion({ candidate, current }: Versions): boolean {
  const newer = parsed(candidate);
  const older = parsed(current);
  if (newer === null || older === null) {
    return false;
  }
  return versionOrder(newer, older) > EQUAL;
}

/**
 * Where a newer version's changes are read: for a `latest` version, its section of the CHANGELOG; for a `next`
 * snapshot, the comparison of the commit the board runs with the snapshot's commit, or the snapshot's history when
 * the board runs a release, which names no commit.
 * @param whatsNew - The newer version, the version that runs, and the Release track.
 * @param whatsNew.running - The version that runs.
 * @param whatsNew.track - The Release track.
 * @param whatsNew.version - The newer version.
 * @returns A link to the changes.
 */
export function whatsNewLink({ running, track, version }: WhatsNew): string {
  const newSha = shaOf(version);
  if (track === "latest" || newSha === "") {
    return `${REPOSITORY}/blob/main/CHANGELOG.md#${version.replaceAll(".", "")}`;
  }
  const runningSha = shaOf(running);
  if (runningSha === "") {
    return `${REPOSITORY}/commits/${newSha}`;
  }
  return `${REPOSITORY}/compare/${runningSha}...${newSha}`;
}

/**
 * The command that installs `version`, after which the board's service is restarted.
 * @param version - The version to install.
 * @returns The npm command.
 */
export function updateCommand(version: string): string {
  return `npm i -g ${releasePackage}@${version}`;
}

/**
 * A failed update's line, as the Inbox shows it (mattpocock/cookout#1264): rolled back, "cookout 0.24.0 didn't come
 * up, so the board went back to 0.23.5 and its data from before the update"; or kept after a migration on Postgres,
 * "cookout 0.24.0 didn't come up after changing the database, so the board stays on it: restore the database from
 * your own backup".
 * @param failed - The version that failed, the version that runs, and how it failed.
 * @param failed.failed - How it failed.
 * @param failed.running - The version that runs.
 * @param failed.version - The version that failed.
 * @returns The line.
 */
export function updateFailedText({ failed, running, version }: Available & { readonly failed: UpdateFailure }): string {
  if (failed === "migrated") {
    return (
      `cookout ${version} didn't come up after changing the database, so the board stays on it: restore the ` +
      "database from your own backup"
    );
  }
  return `cookout ${version} didn't come up, so the board went back to ${running} and its data from before the update`;
}

/**
 * An update alert's line, as the Inbox shows it: "cookout 0.24.0 is available (you run 0.23.5)".
 * @param available - The newer version and the version that runs.
 * @param available.running - The version that runs.
 * @param available.version - The newer version.
 * @returns The line.
 */
export function updateAvailableText({ running, version }: Available): string {
  return `cookout ${version} is available (you run ${running})`;
}
