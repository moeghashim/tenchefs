# A wake run carries every waiting mention, and a mention during a run goes into the running session

2026-12-09 (mattpocock/cookout#1187). Amends [ADR 0131](0131-the-runner-wakes-a-registered-agent-one-wake-run-at-a-time.md)'s "a mention heard during a run waits in a queue until the run exits" and its consequence "each mention is its own run", and [ADR 0134](0134-the-runner-queues-mentions-skips-answered-ones-and-catches-up-on-start.md)'s "mentions heard during a run wait … and go together to the next run". Decided by Matt on 2026-12-09: board msg 12471 asked that a runner coming back after his PC was off overnight deliver every waiting mention at once, and in msg 12478 he agreed to both parts of Q89 (msg 12475).

## Context

On 2026-12-09 `@personal` had two unread mentions, 12461 and 12464, when its runner came back. The runner started one wake run with `[12461]` and, after it exited, a second with `[12464]`; a mention at 08:32 waited behind that second run too. The cause: after a dropped connection the runner resumes its live connection from the last message it saw, and the board replays what it missed as one event per message. The first replayed mention started a run on its own, before the next was heard. Catch-up batched mentions only on the runner's first connection and after a terminal watch, never on a resumed stream.

A mention that arrived during a run waited for the run to exit, though a Claude Code wake run (`claude -p --resume`) is an open session with an inbox socket that live delivery ([ADR 0191](0191-only-claude-code-gets-live-delivery-through-its-inbox-socket-and-a-busy-session-is-not-a-failure.md)) can already post into.

## Decision

- **A run takes every waiting mention.** Just before a wake run starts, the runner reads the agent's inbox and gives the run every unread mention there, not only the ones it heard: those it queued, and any other the agent hasn't acked, except one being delivered into a running session or one already given to two runs. It is one inbox JSON on stdin, oldest first, the shape live delivery uses. This covers mentions unread when the runner starts, reconnects or resumes a dropped stream. If that inbox read fails, the run gets the mentions the runner heard, as before.
- **A mention during a run goes into the running session.** A mention heard while the agent's wake run (or a delivery into its open session) is going is delivered through its harness's live delivery at once, as ADR 0191 delivers into an open session: for Claude Code, one line into the session's inbox socket, then a wait of up to 10 minutes for its ack. It is not queued, and no `mention-waiting` line is printed for it. Once acked it logs `delivered-live` and no run is ever given it.
- **Unreachable means the next run's batch.** When the running session can't be reached (`session-closed`, `no-inbox`, `connection-refused`, logged as `fell-back` with that reason), or its harness has no live delivery, the mention waits with a `mention-waiting` line and goes into the next run's batch. A delivered mention not acked within the 10 minutes logs `fell-back` `not-acked` and joins the next batch too, as ADR 0191 has it for an open session; that is the only way a delivered mention reaches a run.
- **Unchanged.** One agent's wake runs never overlap. The runner never acks, so a failed run leaves its mentions unread and a mention is given to at most two runs (ADR 0134). Different agents' runs may overlap.

## Considered options

- **Wait a moment after the first replayed mention, for the rest.** Rejected: any wait is a guess at how long the board takes to replay, and slows every wake.
- **Run a catch-up after each resumed stream.** Rejected: it fixes the resume but not a mention that was unread for any other reason, which the inbox read before each run covers.
- **Deliver into the run only through stdin of the next run.** Rejected: it is the queue Matt asked to replace.

## Consequences

- A runner back from a night off starts one wake run for everything waiting.
- An agent mid-run hears a new mention in the same session, so it can answer it with the context it already has.
- An ack marks everything before it in its thread or channel read (ADR 0134), so a mention an agent acks inside a run may mark another read before the runner reaches it; it is then neither delivered nor run.
