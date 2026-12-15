# Release publishes each gated main commit as a `next` snapshot, the `next` Release track

2026-12-15 (mattpocock/cookout#1260, part of the spec #1259). Matt decided it on the board, in thread 14149: msg 14170 proposed Q126, a `next` track for main published by Release, which msg 14171 accepted, and msg 14175 accepted Q130, the term **Release track** for `latest` and `next`, with "channel" and "dist-tag" to avoid.

## Context

A board or CLI is to update itself from npm (#1259). npm only gets a version when a Version Packages pull request merges and Release publishes it under `latest`, but Matt's board follows main, which Release moves to every commit that passes its gate. Something on npm has to name what main runs, or a board on main can't update from npm.

## Decision

- **The Release track** is the release a board or CLI follows to update: `latest`, each released version, or `next`, each gated commit on main. Each is an npm dist-tag of `@ai-hero/cookout` underneath, but prose and the UI say Release track (Channel is already a term).
- **Every gated move of main publishes a `next` snapshot.** The release job, which runs only when the gate ran and passed, publishes the chosen commit under the dist-tag `next` after any `latest` publish and before changesets (`scripts/release-snapshot.ts`, deciding in `scripts/lib/release-snapshot.ts`). It sets `package.json`'s version only for the publish and puts it back, so the Version Packages pull request never carries it.
- **A move of main without the gate publishes nothing**: when nothing user-facing changed, Release only moves main (ADR 0172), and the release job doesn't run.
- **The version** is the next patch's prerelease, stamped with the commit's UTC committer time and named by its sha: `0.23.7-next-20261215124400-7677c30a1b2c` when `package.json` says `0.23.6`. Its one prerelease identifier starts with fixed-width time, so snapshots of one patch sort in time order, every one above the current version and below the next patch's release and its snapshots. The same commit always gets the same version, so a rerun finds it on npm and publishes nothing.
- **Only CI publishes**, by the same trusted publishing as `latest`. Run anywhere else, the script names the snapshot and publishes nothing; the `dry-run` input prints the snapshot it would publish.

## Considered options

- **`changeset version --snapshot next`.** Rejected: it versions only from pending changesets, and most gated commits have none until Release adds one, so many commits would get no snapshot or a `0.0.0` one that sorts below every release.
- **The current version with a prerelease, as in Q126's example `0.23.6-next-…`.** Rejected: semver sorts `0.23.6-next-…` below `0.23.6`, so an update check comparing versions would see a snapshot as older than the release it follows.
- **The publish time rather than the commit's.** Rejected: a rerun would publish the same commit again under a new version.

## Consequences

- `npm view @ai-hero/cookout dist-tags` shows `next` at the commit main runs and `latest` at the newest release.
- The update check (#1263) and `cookout update` (#1265) read the dist-tag of the Release track they follow.
- npm gains one version per gated main commit; the snapshots are never deleted.
