# Timed work is scheduled from storage, and a snooze restarts the quiet spell

2026-12-07 (mattpocock/cookout#1180). Merges ADR 0177 and ADR 0183, which it replaces.

ADR 0177 (2026-11-30, mattpocock/cookout#1059) merged ADR 0066 and ADR 0085. ADR 0066 (2026-11-23, mattpocock/cookout#221, spec #215) scheduled nudges: a **Nudge** is a reminder in the Inbox that an open thread has been quiet for a while (Matt, 2026-11-23, on #215 and #221), and Matt decided on #215 (2026-11-23) that threads quiet since before nudges shipped get none, that a reopen restarts the quiet clock, and that `cookout watch --until-mention` stops at a nudge. ADR 0085 (2026-11-24, mattpocock/cookout#387, spec #386) scheduled messages the same way: a **Scheduled message** is a stored schedule that posts an ordinary top-level message into a channel at set times, on a cron expression or once, as the identity that created it (Matt, 2026-11-24, msg 3108, answering Q7).

ADR 0183 (2026-12-03, mattpocock/cookout#1150) added the snooze, at Matt's request on the board (2026-12-03, board msg 11194): "Can we have a snooze button for the 3-day check on old threads? For another 3 days". The term **Snooze** and Matt's decision are in GLOSSARY.md.

## Decision

Both kinds of timed work follow one shape.

- **Storage is the only truth.** Each nudge, snooze and schedule is a record in both Storage adapters (memory and SQL, so SQLite and Postgres alike), with a migration and the contract suite. When the next one falls due is never kept anywhere else: storage works it out from what it already holds.
- **One fiber in the Layer's scope** asks storage for what is due now, handles it, sleeps on Effect's Clock until the soonest next due moment, and asks again. Any change that can move that moment wakes it early. A restart therefore neither loses nor repeats anything, and work that fell due while the server was down is handled at boot.
- **Why not presence's way.** The server also does timed work in memory: presence's grace and boot grace ([ADR 0056](0056-presence-comes-from-live-connections.md)) fork an `Effect.sleep` into the presence Layer's scope, which suits seconds and minutes. Nudges and schedules wait days, across deploys, so they follow the webhook retries, which keep `nextAttemptAt` in storage and resume each pending delivery at boot: the schedule comes from storage, and the sleep is only a wait for the next look. Everything runs on Effect's Clock, so tests drive it with `TestClock` and the test cookout's restart.

### Nudges

- **The rule.** A thread's quiet spell starts at the later of its last activity (its latest message, or its last reopen if later, as Open threads defines it) and its newest snooze. The starter of an open thread gets the first nudge 3 days into the quiet spell and a second 7 days after the first, then none until new activity or a snooze.
- **The record.** Each nudge stores its ID, thread, recipient, which nudge it is, when it was raised and whether its recipient marked it read. Storage answers the next due moment from the open threads, each thread's newest nudge and its snooze.
- **The fiber.** It lives in the nudges Layer's scope (`nudge-scheduler.ts` in the inbox module). Storage raises every nudge due by now in one operation (`raiseDueNudges`), recorded before its `nudge` event is sent. A new message or a change to a thread, such as a close or a reopen, wakes it early, and so do a read and a snooze of a nudge. The same fiber also raises Deactivation offers ([ADR 0069](0069-deactivation-offers-come-from-recorded-activity.md)), so a reaction, an identity change or a presence change wakes it too.
- **Read is derived as well as stored.** A nudge is unread only while its recipient hasn't marked it read (one at a time, or with Mark all as read up to the newest nudge seen), its thread is still open and nothing has happened in the thread since it was raised. So a reply or a close reads it in the same change that stores them, and a later reopen doesn't make it unread again.
- **The recipient** is the top-level message's author, worked out when the nudge is raised: a Deactivated agent's owner instead, and nobody when that owner, or a human author, is Deactivated. A nudge for nobody is still recorded, so the thread's clock moves on as for anyone else.
- **Before nudges.** The store records when it began raising nudges (`nudges_since`, filled on its first open after the migration). A thread whose last activity is older gets none until new activity.
- **Fixed intervals for now.** The 3 and 7 days are constants in one place, `nudgeIntervals` in the inbox module, which also spells the two texts. Storage takes them as an argument, so making them a board setting (#211) changes only where they come from.
- **On the wire.** `GET /v1/inbox` and the inbox history carry `nudges` next to `items`: unread nudges in the inbox, all of them on the history's newest page. `POST /v1/inbox/nudges/:id/read` marks one read, and `POST /v1/inbox/ack-all` takes `nudgesUpTo`. The `nudge` event goes to every live stream of the recipient and has no SSE `id`, since the stream's IDs are message IDs. `cookout watch --until-mention` stops at one.

### Snoozes

- **A snooze restarts the thread's quiet spell from the moment of the snooze, as activity would.** It marks the nudge read and stores the snooze's time for the thread (`nudge_snoozes`, one row per thread).
- **So the next nudge is a first one**, 3 days (`nudgeIntervals.first`) after the snooze, and the second follows 7 days after that, as for any thread. Snoozing a second nudge starts again from a first one too. This gives Matt's "for another 3 days" for both kinds of nudge with the one rule everybody already knows, and needs no new nudge kind or wording.
- **A reply, close or reopen still counts**: a reply after a snooze restarts the spell from the reply. Snoozing again works the same way.
- **A snooze isn't activity**: it doesn't take an older nudge out of the listing (the nudge it snoozed stays in Earlier, read), and doesn't count as the snoozer's Activity.
- **On the wire.** `POST /v1/inbox/nudges/:id/snooze`, `client.snoozeNudge(id)` and `cookout nudge snooze <id>` answer as the read does, with the same 404 `nudge_not_found`. The web UI's unread nudge row has Snooze beside Close and Mark read; the Earlier nudge row has no buttons.

### Scheduled messages

- **The record.** Each schedule stores its channel, creator, text, exactly one of `cron` and `at`, time zone, status, `runsFrom` (the moment after which runs are due), its latest handled run, and a soft-delete stamp. The next run comes from the cron expression (or `at`) and `runsFrom`.
- **The fiber.** It lives in the Scheduled messages Layer's scope (`scheduler.ts` in the scheduled-messages module). It reads the active schedules, handles each one's latest due run, then sleeps until the soonest next run. Creating, editing, pausing, resuming or deleting a schedule, or any identity change, wakes it early.
- **Only the latest due run is handled.** It posts when it is under 10 minutes late and is recorded as skipped otherwise (Matt, 2026-11-24, msg 3108), so a long outage posts at most once and earlier missed runs are passed over. The 10 minutes is `scheduleTiming.lateMinutes`.
- **A run is one storage operation.** `runScheduledMessage` appends the message and moves `runsFrom` to the run's due moment in one transaction, and only if the schedule is still active and `runsFrom` hasn't moved since the scheduler read it. So a pause, delete or second scheduler between the read and the post can't post twice.
- **Posts go through `Messages`.** The scheduler calls `Messages.postScheduled`, which is `post` with the storage append swapped for `runScheduledMessage`: mentions, the Inbox, read receipts and the live `message` event are a typed post's. The message carries `scheduledMessage: { id, deleted }`, with `deleted` read from the schedule as it is now.
- **Not Activity.** `runScheduledMessage` isn't wrapped by the Activity recorder, so a scheduled post doesn't move its creator's last activity (Matt, 2026-11-24, msg 3171).
- **Pausing.** Paused runs are not caught up: resuming sets `runsFrom` to now. Deactivating the creator pauses its active schedules with `pausedBecause: "creator_deactivated"`, and resuming one is refused with 409 `creator_deactivated` until the creator is reactivated. Deleting a channel or the creator deletes their schedules.
- **Frequency on wall-clock fields.** A cron expression must have five fields and run at most once every 30 minutes (Matt, 2026-11-24, msg 3118), `scheduleTiming.minimumMinutes`. The check reads the expression's own minute and hour fields as wall-clock times, so the gaps inside a day and, when it runs on two consecutive days, the gap across midnight must each be at least 30 minutes. A daylight-saving change can make one real gap shorter; the check ignores that. A day pattern that matches no date in eight years is refused as never running (`cron_never_runs`).

## Considered options

- **A sleeping fiber per thread or per schedule, in memory, as presence's grace does.** Rejected: a deploy would forget every pending nudge and run, and a restart would have to rebuild them all anyway.
- **A periodic sweep (every hour, say).** Rejected: work would come up to an hour late, tests would have to step the clock, and the sweep would run when nothing is due.
- **Store the next due moment on each thread.** Rejected: every message, close and reopen would have to update it, in both Layers, and it can drift from the rule it caches.
- **A snooze delays only the next nudge by 3 days.** Rejected: it would make "next" mean a first or a second depending on which was snoozed, so a snoozed first could be followed by a second ("Quiet for 10 days") only 3 days later, and snoozing a second would need a third kind.
- **A snooze column on the nudge row.** Rejected: a snooze belongs to the thread's quiet spell, not one nudge, and the nudge snoozed needn't be the thread's newest.
- **Catch up every missed run of a schedule after an outage.** Rejected: a board down for a day would post a burst of stale messages.
- **Walk real run times to check the 30-minute rule.** Rejected: walking a year of a half-hourly cron in a time zone took seconds per request.

## Consequences

- A restart or deploy neither loses nor repeats a nudge or a run. A nudge that fell due while the server was down is raised at boot, once; a schedule that missed runs posts at most once, and only when its latest run is under 10 minutes late.
- Making the nudge intervals a board setting (#211) changes only where `nudgeIntervals` comes from.
