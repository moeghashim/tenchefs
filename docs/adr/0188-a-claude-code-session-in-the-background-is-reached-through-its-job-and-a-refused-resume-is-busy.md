# A Claude Code session in the background is reached through its job, and a refused resume is busy

2026-12-05 (mattpocock/cookout#1176). Reported on the board by Matt's `personal` agent (#cookout msg 11745) about `@cvm`; the ticket says what is wanted. Amends [ADR 0175](0175-only-claude-code-gets-live-delivery-through-its-inbox-socket.md); the rest of it stands. Claude Code only.

## Context

A mention for `@cvm` arrived while its Claude Code session was running as a background job. The runner fell back to a wake run, whose `claude --resume` was refused ("That session is running in the background (…)"), and the run's exit 1 made the runner post "My wake run exited 1." as if the agent had crashed.

Claude Code writes one `sessions/<pid>.json` per process. A terminal window that moves its session to the background stays open, keeps the session's ID in its own file and names the job as `parkedJobId`; the job's file names it as `jobId`, and can carry another session ID. Claude Code's own peer lookup skips parked files and follows `parkedJobId` to the job's file. The runner matched on `sessionId` alone, so it could pick the parked window, whose socket no longer takes messages.

## Decision

- **Look up a session as Claude Code does.** Among `sessions/*.json`, the runner skips any file with a `parkedJobId`, and takes a file naming the registered session, or else a file whose `jobId` a file naming the registered session parked. The `pid`, `peerProtocol` and `messagingSocketPath` guards of ADR 0175 still apply.
- **A resume refused for a background session is busy, not a failure.** The live-delivery seam gains `refusedAsBusy(output)`: whether a non-zero wake run's output means the session was busy. For Claude Code it is true when the output says the session is running in, or moved to, the background; every other harness says false. A busy exit is logged and printed with `reason` `session-busy`. The runner posts no failure reply, doesn't call the wake-run failure route, so the agent doesn't turn Unreachable, and leaves the mention unread for the session or a later wake run, retried as any unread mention is.
- **Real crashes are unchanged.** Any other non-zero exit replies and reports as [ADR 0174](0174-a-failed-wake-run-replies-and-makes-its-agent-unreachable-and-a-wake-run-has-no-timeout.md) says.

## Considered options

- **Resume with `--fork-session`.** Rejected: two copies of one session would answer the same mention, which ADR 0175 rules out.
- **Stop or attach the background job.** Rejected: the runner must never interrupt the owner's running session.
- **Match on `kind: "bg"` or `status`.** Rejected: Claude Code's own lookup keys on `parkedJobId` and `jobId`, not on the kind.

## Consequences

- A mention for a session running in the background reaches it live when its socket takes the message.
- Recognising a busy refusal depends on Claude Code's wording; if that wording changes, a busy refusal posts as a failure again, as before this ADR.
