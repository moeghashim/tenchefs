# The board checks its Release track daily and tells admins in the Inbox

2026-12-15 (mattpocock/cookout#1263, spec mattpocock/cookout#1259). Matt decided it on the board, in thread 14149: msg 14155 asked for a new version to appear in admins' Inbox with a link to the changelog; msg 14158 proposed Q121 (revised), a daily read of the npm registry and one Inbox item per admin that a newer version replaces, with a setting that turns the check off; and Matt accepted the round in msg 14173 ("Yep, sounds good"). Msg 14178 asked Q132, that the item on a Postgres board says the board can't back up the database, and Matt accepted it in msg 14179. The name "update alert" is proposed, not approved.

## Context

A self-hosted board (ADR 0200) ran whatever version was installed until someone thought to look at npm. The Release track (ADR 0197) the board follows, `latest` or `next`, already named the version it should run next, and the Inbox already carried items that are no message: offline alerts and Login alerts.

## Decision

- **A `releases` module reads a track's version.** `ReleaseRegistry` reads the dist-tag of `@ai-hero/cookout` that names the track from the npm registry, failing with a reason when the registry can't be reached or names no version. The CLI's own update notice (#1265) will reuse it; tests swap in a fake.
- **The board reads it once a day.** When it starts and then every 24 hours, it reads the version on `COOKOUT_RELEASE_TRACK` (default `latest`). A read that fails posts nothing and waits for the next day. `COOKOUT_UPDATE_CHECK=false` turns the check off, and the board then never reads the registry.
- **A newer version is an update alert for each admin.** It is a third kind of Inbox alert, beside offline alerts and Login alerts: same ID sequence, read and cleared the same way, sent live as an `offline-alert` event. It says "cookout 0.24.0 is available (you run 0.23.5)" and links what's new: a `latest` version's CHANGELOG section, or for a `next` snapshot the comparison of the running commit with the snapshot's (its commits when the board runs a release). Non-admins and deactivated admins get none.
- **There is never more than one per admin.** A newer version replaces an admin's earlier update alert, which leaves the Inbox and its history; the same version again adds nothing, even after the admin read it.
- **The item shows the command that updates** (`npm i -g @ai-hero/cookout@<version>`) until the Update button of #1264 exists. On Postgres it first warns that the board can't back up its database, so take your own backup first.
- **The day's answer is cached in the alerts.** The check holds no other cache: the stored update alert is what the board last told each admin, and the next read is a day later.

## Considered options

- **Ask GitHub for the newest release tag**, as Hermes does (msg 14158). Rejected: the board installs from npm, and a `next` snapshot is a dist-tag, not a release.
- **A Nudge-like reminder that repeats.** Rejected (msg 14155, Q121): one item per admin, replaced by a newer version, is enough.
- **A banner in the web UI only.** Rejected: the CLI's `cookout inbox` would never see it.

## Consequences

- Every board reads the npm registry once a day unless its admin turns the check off; a board that can't reach npm raises nothing.
- `InboxAlert` gains `UpdateAlert`, so an SDK caller that tells alerts apart by `"login" in alert` meets a third shape, told apart by `"update" in alert`.
- The `offline_alerts` table gains the update columns, and its check that each row is exactly one kind counts three.
