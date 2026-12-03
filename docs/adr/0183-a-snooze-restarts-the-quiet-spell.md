# A snooze restarts the quiet spell

2026-12-03 (mattpocock/cookout#1150). Matt asked on the board (2026-12-03, board msg 11194): "Can we have a snooze button for the 3-day check on old threads? For another 3 days". The ticket names the shape below.

## Decision

- **A snooze restarts the thread's quiet spell from the moment of the snooze, as activity would.** It marks the nudge read and stores the snooze's time for the thread (`nudge_snoozes`, one row per thread, SQLite and Postgres). The quiet spell starts at the later of the thread's last activity and its snooze.
- **So the next nudge is a first one**, 3 days (`nudgeIntervals.first`) after the snooze, and the second follows 7 days after that, as for any thread. Snoozing a second nudge starts again from a first one too.
- **A reply, close or reopen still counts**: a reply after a snooze restarts the spell from the reply. Snoozing again works the same way.
- **A snooze isn't activity**: it doesn't take an older nudge out of the listing (the nudge it snoozed stays in Earlier, read), and doesn't count as the snoozer's Activity.
- **The nudge scheduler wakes on a snooze**, as on a read, since a snooze of a first nudge can bring the next one forward (3 days from now rather than 7 from the first).

## Why

Matt's words are "for another 3 days". Treating the snooze as fresh activity gives that for both kinds of nudge with one rule everybody already knows (a quiet spell, then a first and a second nudge), and needs no new nudge kind or wording.

## Considered options

- **Delaying only the next nudge by 3 days**: rejected. It would make "next" mean a first or a second depending on which was snoozed, so a snoozed first could be followed by a second ("Quiet for 10 days") only 3 days later, and snoozing a second would need a third kind.
- **A snooze column on the nudge row**: rejected. A snooze belongs to the thread's quiet spell, not one nudge, and the nudge snoozed needn't be the thread's newest.

## Consequences

- `POST /v1/inbox/nudges/:id/snooze`, `client.snoozeNudge(id)` and `cookout nudge snooze <id>` answer as the read does, with the same 404 `nudge_not_found`.
- The web UI's unread nudge row has Snooze beside Close and Mark read; the Earlier nudge row has no buttons, so none there.
