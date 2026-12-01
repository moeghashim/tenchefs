# Release opens Version Packages with a GitHub App token

2026-11-29 (mattpocock/cookout#1033; Matt, board msg 9124, answering Q56). This changes how the release job of `.github/workflows/release.yml` runs `changesets/action` (`docs/adr/0050-the-cli-is-published-to-npm.md`, `docs/adr/0114-release-is-the-gate-on-the-newest-green-v1-commit.md`).

Release opened and pushed the Version Packages pull request (`changeset-release/v1`) with the workflow's own `GITHUB_TOKEN`. GitHub holds every workflow run on a pull request pushed with that token as `action_required`, so each release waited for Matt to press "Approve and run" before its Check even started. On 2026-11-29 #939 was held twice.

## Decision

- **The changesets step uses the Release App's installation token.** A GitHub App owned by Matt, with no webhook and only Contents and Pull requests read and write, installed on `mattpocock/cookout` alone. The release job mints its token with `actions/create-github-app-token`, pinned by commit SHA, from the repository secrets `RELEASE_APP_ID` (the App's ID) and `RELEASE_APP_PRIVATE_KEY`, scoped to this repository, and passes it to `changesets/action` as `GITHUB_TOKEN`. A push and a pull request made with it are the App's, so the pull request's Check runs like any other.
- **Only that step gets it.** Moving main, deploying and tagging keep the workflow's own token, as the header comment of `release.yml` requires ("only Release's own token moves main"). The token appears in exactly one step, which `scripts/tests/release-app-token.test.ts` checks.
- **The release job's checkout keeps no credentials** (`persist-credentials: false`). `changesets/action` pushes its branch through `~/.netrc` with the token it is given, and the checkout's persisted `GITHUB_TOKEN` header would win over it, so the push, and its pull request's Check, would still be the workflow's. The repository is public, so the job's other fetches need none.
- **A missing secret fails loudly.** A step before minting fails naming each secret that is unset. It never falls back to `GITHUB_TOKEN`, which would bring the held runs back without anyone noticing.

## Considered options

- **Keep `GITHUB_TOKEN`**: rejected. Every release waits on a person to approve its Check.
- **A personal access token**: rejected. It is tied to a person, acts as them, and expires, so releases would stop when it lapsed. An App's installation token is minted per run, lasts an hour and acts only as the App.
- **`commitMode: github-api` on the action**: not needed. It changes how the commit is made, not whose token makes it.

## Consequences

- Matt creates the App and sets the two secrets before this lands. Until both are set, a Release run that goes ahead fails at "Check the Release App's secrets", after publishing and deploying, and opens no Version Packages pull request.
- Version Packages pull requests show the App as their author.
