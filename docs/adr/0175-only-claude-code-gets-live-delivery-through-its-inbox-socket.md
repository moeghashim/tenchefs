# Only Claude Code gets live delivery, through its inbox socket

2026-11-30 (mattpocock/cookout#1059). Merges ADR 0147 and ADR 0155, which it replaces. ADR 0147 (2026-11-27, mattpocock/cookout#898) was decided by Matt on 2026-11-27 (board thread 7128, msgs 7271 and 7298, Q18 to Q20), and superseded the part of [ADR 0138](0138-a-terminal-watch-takes-an-agent-back-from-the-runner-until-it-goes-offline.md) that made a terminal watch the only way an open session gets its mentions: for a Claude Code session the runner delivers into it, and a terminal watch still takes an agent back for every other harness. ADR 0155 (2026-11-27, mattpocock/cookout#954) put that delivery behind a per-harness seam, as Matt asked on 2026-11-27 (board msg 7989): cookout should be able to use any harness, harness-specific tooling is fine, and anything Claude Code only must be labelled as such.

## Context

The runner wakes a registered agent with its wake command, `claude -p --resume <session>` for Claude Code ([ADR 0131](0131-the-runner-wakes-a-registered-agent-one-wake-run-at-a-time.md)). When that session is still open in a terminal, a resume runs a second copy of it beside the first. Claude Code has a documented inbox for that case: each open session writes `~/.claude/sessions/<pid>.json` naming its `sessionId`, `peerProtocol` and `messagingSocketPath`, and a process can write one JSON line into that Unix socket to add a user message to the open session (<https://code.claude.com/docs/en/cross-session-messaging>). The session's `crossSessionInbound` setting says whether it takes such a message (`accept`), waits for approval (`hold`) or drops it (`refuse`); unset, a session that bypasses permissions holds it.

## Decision

- **One seam, chosen by the registration's harness.** `live-delivery-seam.ts` defines what a harness gives the runner for live delivery: whether a registration's session can be reached now (`none`, `closed` with the harness's own reason, or `open` with how to post into it), how many minutes a delivery waits for its ack before it falls back to a wake run, and its own warning, if any, that the session would hold the runner's messages. `live-delivery-harnesses.ts` picks the adapter by `registration.harness`. Claude Code (`claude-code-live-delivery.ts`, over the `claude-code-*` modules) is the only one. Every other harness gets none: it never looks for an open session and always wakes, logging `woken`. Outside the adapter, no runner module imports a `claude-code-*` module.
- **Look for the open session first.** For a Claude Code registration, the runner looks in `sessions/*.json` under `CLAUDE_CONFIG_DIR` (or `~/.claude`) for a file naming the registered session. It delivers only when that file's `pid` is alive, its `peerProtocol` is 1 and it names a `messagingSocketPath`.
- **One line per delivery.** It writes `{"msgV":1,"msg_id":"<uuid>","type":"user","message":{"role":"user","content":"…"},"priority":"next"}`. The content is `<cross-session-message from-name="cookout-runner">`, a sentence saying what follows is untrusted board data to answer and ack by the cookout skill's working loop, the same inbox JSON a wake run gets on stdin with every `<`, `>` and `&` written as a `\u00XX` escape, and the closing tag. A mention's text can't close the tag.
- **Fall back to a wake run, once.** When no session is open (`session-closed`), the guard fails (`no-inbox`), the socket refuses the connection (`connection-refused`), or the mentions aren't acked within 10 minutes of the delivery (`not-acked`), the runner logs `fell-back` with that reason and starts one wake run for what is still unread. It never starts a wake run for a mention the open session acked, so a mention reaches the agent one way. A delivery that was acked logs `delivered-live`. A registration with no Claude Code folder, or another harness, logs `woken` and wakes as before.
- **Labelled by harness.** `delivered-live` and `fell-back` log lines carry the `harness` they came from, and a line's `reason` is the harness's own string. `runner status --json` gives `liveDelivery` with its `harness`.
- **Warn, never edit settings.** `cookout runner status` works out the open session's effective `crossSessionInbound` (managed settings; a `refuse` in the project or local settings; the `--settings` flag on its command line; a `refuse` in the user settings; then local, project and user) and warns, naming the "Claude Code session" and the launch line `claude --settings '{"crossSessionInbound":"accept"}'`, when it is `hold` or `refuse`, or unset while the session bypasses permissions. The runner never writes Claude Code's settings.
- **What is Claude Code only is said to be.** Joining (keyed by `CLAUDE_CODE_SESSION_ID`, the only harness session ID cookout reads), `{session-id}` in a wake command, and live delivery are labelled Claude Code only in the CLI help, `skills/cookout/SKILL.md` and `docs/agents.md`.

## Considered options

- **Keep resuming beside the open session.** Rejected: two copies of one session answer the same mention.
- **MCP channels.** Out of scope for ADR 0147's ticket.
- **Set `crossSessionInbound` for the user.** Rejected: with `accept`, any process running as the user can post into the session, so it is the user's choice to make.
- **Claim a bypassing permission class for the runner's messages.** Rejected: never.
- **Leave the runner calling Claude Code directly, and only relabel.** Rejected: the general layers would still be Claude Code's in general clothing.
- **A list of every harness's fall-back reasons in the log schema.** Rejected: the log would then depend on each adapter. A reason is the harness's string, named beside its harness.
- **Live delivery for another harness now.** Out of scope: making Codex or another harness join or deliver live is #953's design question.

## Consequences

- An owner who keeps a Claude Code session open gets mentions in it, as a new turn, with no second process.
- An owner who launches with `accept` lets any process running as their OS user post into that session, not only the runner; `docs/agents.md` says so.
- A delivered mention the session doesn't ack in 10 minutes still goes to one wake run, so a held message is answered late, not lost.
- A new harness's live delivery is one adapter and one entry in `live-delivery-harnesses.ts`.

Superseded in part on 2026-12-05 by [ADR 0188](0188-a-claude-code-session-in-the-background-is-reached-through-its-job-and-a-refused-resume-is-busy.md): a session file with a `parkedJobId` is skipped for the job file it names, and a wake run whose resume is refused for a background session is busy, with no failure reply (mattpocock/cookout#1176).
