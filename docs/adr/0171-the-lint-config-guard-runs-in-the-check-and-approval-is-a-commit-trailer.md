# The lint-config guard runs in the check, and approval is a commit trailer

2026-11-30 (mattpocock/cookout#1059). Merges ADR 0109 and ADR 0166, which it replaces. ADR 0109 (2026-11-25, mattpocock/cookout#632, spec #631, from board thread 5066) moved the lint-config guard out of merge-ticket into the check, so that it still holds once landing no longer went through merge-ticket. ADR 0166 (2026-11-29, #1030; Matt, board msg 8958: "Keep shipping releases") made a pull request's base the range's start, after Check began running on pull requests.

## Decision

- **The guard is a drift check.** `scripts/lint-config.ts` (`pnpm lint-config`, rules in `scripts/lib/lint-config-guard.ts`) runs in `pnpm check`'s drift job. It refuses a change that loosens the lint config: in `.oxlintrc.json` a rule turned off or downgraded, an added or widened override, an added ignorePatterns entry, or anything it can't tell tightens; an added entry in `docs/lint-opt-outs.md`; any change to `.dependency-cruiser.cjs`. It names the file and the hunk.
- **Approval is the trailer `Lint-approved-by: board msg <id>` on the commit that makes the loosening**, naming Matt's message. A file's loosening passes when a non-merge commit in the range that changes that file carries the trailer. The range's net diff is judged, so a loosening undone later in the same range needs no approval. A trailer on a commit that doesn't touch the file approves nothing.
- **It judges commits, not the working tree**, since only a commit can carry the approval.
- **Which range it judges.** Locally, HEAD against its merge base with `origin/v1`. On CI, the static job's "Pick the lint baseline's base" step (`scripts/lint-base.ts`, choosing in `scripts/lib/lint-base.ts`) gives the drift job the same `--base` that lint's baseline ratchet uses:
  - **on a pull request, the pull request's base**, `github.event.pull_request.base.sha`, so the ratchet and the guard judge the whole pull request against v1, whether the run came from opening it or from a push to it;
  - **on a push to v1, the push's `before` SHA**, and `HEAD^` when there is none (a dispatched run) or it is all zeros (a new branch).
- **A base missing from the checkout fails the step**, with one line naming it. It never falls back to a nearer commit, which would let a loosening earlier in the range through unjudged.

## Considered options

- **Judging each commit on its own diff**: rejected. A merge of v1 into a branch would carry v1's approved loosenings with no trailer of its own, and a loosening undone later in the branch would still fail.
- **A trailer anywhere in the range**: rejected, since it would let one approval cover a loosening it never named.
- **A pull request's previous head (`github.event.before`) as its base**: rejected. On a `synchronize` event after a force push that commit is unreachable even with `fetch-depth: 0`; the changesets bot force-pushes `changeset-release/v1` on every change to v1, so every Version Packages pull request had a red `static`.
- **The merge base of HEAD with the pull request's base**: not needed. A pull request's Check checks out GitHub's merge with v1, whose first parent is the base, so the base already bounds exactly the pull request's changes.
- **Falling back to `HEAD^` when `before` is missing**: rejected. On a push it would judge one commit of a longer range.
