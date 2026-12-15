# `cookout update` installs beside, checks, then switches, and other commands say once a day

2026-12-15 (mattpocock/cookout#1265, part of the spec #1259). Builds on [ADR 0197](0197-release-publishes-each-gated-main-commit-as-a-next-snapshot.md) (the `latest` and `next` Release tracks) and [ADR 0199](0199-cookout-runner-stop-and-restart-drain-wake-runs-by-default.md) (the draining restart). Matt accepted Q122 (the CLI update and its notice) and Q123 (the runner's 15-minute deadline) in board msg 14158 and confirmed them in board msg 14173, on 2026-12-15.

## Context

Nothing told a CLI user that a new version was out, and updating meant knowing to run `npm i -g @ai-hero/cookout` again. A download that broke halfway left a broken `cookout` on the PATH.

## Decision

- **`cookout update`** reads the newest version of the CLI's Release track from the npm registry's dist-tags of `@ai-hero/cookout`. With nothing newer it prints `{ track, updated: false, version }` and installs nothing.
- **Beside, checked, then switched.** It installs the new version with `npm install --prefix` into a temporary folder, runs that copy's `cookout --version`, and only when that prints the new version runs `npm install -g @ai-hero/cookout@<version>`. A copy that fails its check is refused with `update_check_failed` and the global install is left alone, so a broken download never replaces a working CLI.
- **Only for `npm i -g`.** It updates only when the running script, symlinks resolved, sits under `<npm prefix -g>/lib/node_modules/@ai-hero/cookout`. Any other install (a clone, pnpm, a bundled copy) is refused with `not_an_npm_install`, whose message names the `npm i -g` command, and nothing is installed.
- **The CLI's Release track** is kept in `release-track` in the config folder (beside the credentials file), set by `cookout update --track <latest|next>`, default `latest`.
- **The notice.** Every other command but `update` and the `board` ones (the board has its own check, #1263) reads the track's version at most once a day, keeping the time of the last check in `update-checked` in the config folder, and when it is newer prints `cookout <version> is available: run cookout update` on stderr, never stdout, so JSON on stdout is unchanged. It never runs in a wake run (`COOKOUT_WAKE_RUN`), where nobody reads stderr. A registry it can't read in 5 s says nothing; the check is spent for the day either way, so an offline machine pays the wait once a day at most.
- **One seam.** The registry read is one `ReleaseRegistry` reference that `runCookout`'s layers can replace; the test harness gives a fake one and turns the notice off unless a test asks for it, so no test reaches npm.
- **The runner restart is the next ticket (#1266).** After switching, `cookout update` will restart a running runner with ADR 0199's draining restart, waiting at most 15 minutes (Q123) for wake runs in progress and then stopping the rest as `--now` does. There is no hold: an update happens only when someone runs `cookout update`.

## Considered options

- **`npm install -g` straight away.** Rejected: a download that fails halfway, or a version that doesn't start, would replace a working CLI with nothing to fall back to (Q122).
- **Asking `npm view` for the version.** Rejected for the notice: spawning npm before a command costs far more than one HTTP request, and a hung npm can't be given a deadline as cleanly. `update` uses the same seam so both read the same version.
- **Updating any install.** Rejected: the CLI can't know how a clone or another package manager should be updated, and a wrong guess breaks an install it doesn't own.

## Consequences

- A CLI user learns of a new version within a day of it reaching their track, with one stderr line a day at most.
- `cookout update` needs a writable npm global folder, as `board install` does ([ADR 0200](0200-npm-is-the-main-install-path-for-the-board.md)); otherwise its `npm install -g` fails with `service_command_failed` after the check, and the old version stays.
- Until #1266 lands, a runner keeps running the old version after an update until it is restarted.
