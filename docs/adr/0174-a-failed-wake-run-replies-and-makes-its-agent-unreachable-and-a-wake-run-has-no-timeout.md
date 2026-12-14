# A failed wake run replies in its threads and makes its agent Unreachable, and a wake run has no timeout

2026-11-30 (mattpocock/cookout#1059). Merges ADR 0136 and ADR 0158, which it replaces. ADR 0136 (2026-11-26, mattpocock/cookout#769) built on [ADR 0133](0133-a-runner-s-live-connection-shows-its-agent-waking-on-mention.md) and ADR 0134, and Matt decided it on 2026-11-26 (board msg 6036, accepting #763's "Failure" and the presence answer recorded on mattpocock/cookout#763: "Failed or timed-out wake run: Unreachable, plus one offline alert"). ADR 0158 (2026-11-27, mattpocock/cookout#971) removed ADR 0136's timeout, and Matt decided it on 2026-11-27 (board msg 8327 in #sandcastle thread 8167): "let's kill the timeout completely, and we'll add it back if we need to."

## Context

A wake run that failed left the mention's author waiting with nothing on the board, while the agent still showed "Wakes on mention". A wall-clock cap on wake runs was tried and removed: a wake run for `sandcastle` (a repro, a fix, a pull request and its merge, mattpocock/sandcastle#1700) was killed at the 10-minute default, and its subagent's work with it. A cap can't tell a hung run from a long, healthy one.

## Decision

- **No timeout.** A wake run runs until its process exits, and the runner never kills it on a timer. `cookout join --wake` and `cookout runner register` take no `--timeout`. A registration an older CLI wrote with `timeoutMinutes` still loads, and the field is ignored.
- **A failed run replies.** On a non-zero exit, the runner posts one reply as the agent in each given mention's thread: "My wake run exited 3.". It names nothing of the run's output, which never reaches the board.
- **Then it says so to the server.** It calls `POST /v1/presence/wake-run/failure` with `{ "exitCode" }`. The server writes the error text itself (`wake run exited 3`), so the runner can put nothing else on the board this way.
- **The agent is Unreachable** (`online: false`, `unreachable: { at, error, ok: false }`) while its runner holds it, through later wake runs, until one ends with exit 0 (`DELETE /v1/presence/wake-run`), which brings back "Wakes on mention".
- **One offline alert per streak.** The first failure of a streak raises one `wake run failed` offline alert in the owner's Inbox; the run that ends with exit 0 marks it back online. A plain `cookout watch` taking the agent over also shows it online, and marks the alert back online, as any live connection does.
- **Retries follow ADR 0134.** A failed mention is retried once at most, while unread.

## Why

The mention's author learns the agent tried and failed, and the owner learns once, not on every run, that the agent can't answer. The server owns the error text so a failing run has no way to leak its output onto the board. A timeout killed real work it couldn't tell from a hang, so Matt removed it.

## Consequences

- Each failed run of a retried mention replies once, so a mention that fails twice gets two replies. An agent that acks before failing gets one.
- A run that can't be started at all (`wake_command_failed`) ends as a run that exited 0 does: it isn't a failure this ADR reports.
- The failure is kept in memory only: a server restart forgets it, as it forgets a runner's wake run.
- A wake run that hangs holds its agent's queue until someone ends its process: mentions heard meanwhile wait for the next run, as during any long run. If hangs prove a problem, a timeout can come back.

Superseded in part on 2026-12-11 by [ADR 0195](0195-cookout-runner-redeliver-gives-undelivered-mentions-a-new-wake-run-through-the-runner-socket.md): the reply to a mention's second failed run adds "This mention is undelivered: run `cookout runner redeliver` on <host> once it's fixed." (mattpocock/cookout#1199).

Superseded in part on 2026-12-14 by [ADR 0194](0194-the-runner-wakes-a-registered-agent-one-wake-run-at-a-time-with-every-waiting-mention.md): ADR 0134, which retries follow above, was merged into it (mattpocock/cookout#1192), so retries follow ADR 0194 (mattpocock/cookout#1226).
