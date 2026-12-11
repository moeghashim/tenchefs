# `cookout runner redeliver` gives undelivered mentions a new wake run, through the runner's socket

2026-12-11 (mattpocock/cookout#1199). Amends [ADR 0194](0194-the-runner-wakes-a-registered-agent-one-wake-run-at-a-time-with-every-waiting-mention.md) (the two-run limit now has a way back) and [ADR 0174](0174-a-failed-wake-run-replies-and-makes-its-agent-unreachable-and-a-wake-run-has-no-timeout.md) (the second failure's reply). Matt decided it in board thread 13178 on 2026-12-11: msg 13187 asked for one command, run on the runner's machine, that recovers from any harness failure ("I don't know if we want to over-index on a specific type of error from the harness"), and msg 13190 accepted the term **Undelivered mention** (Q92 in msg 13188: "I like the idea of a term which is the undelivered mention … it is useful to have this because then you don't have to restart the Cookout runner"), with Q93 to Q95 of msg 13188 setting the command and the reply.

## Context

Between 06:00 and 12:05 on 2026-12-11, 14 wake runs (personal, finance, sandcastle, skills) failed in about 1.5 s each, because Claude Code's login on Matt's machine had expired. ADR 0194 gives a mention to two runs at most, so each of those mentions went to two failing runs and then was never tried again, though it was still unread. Once the login was fixed, the only ways to get them answered were to restart the runner (whose catch-up gives every unread mention a run) or to mention each agent again.

## Decision

- **Undelivered mention.** A mention for an agent on a runner that has stopped trying it: it went to two wake runs and is still unread. The runner keeps run counts in memory only, so a runner that restarts has none, and its catch-up gives every unread mention a run.
- **`cookout runner redeliver [--agent <name>]`**, run on the runner's machine with the runner's `COOKOUT_STATE_DIR`, tells the running runner to forget the run count of every undelivered mention, for every agent it wakes or only `--agent`. Before it forgets, the runner reads each agent's inbox, so only mentions still unread count. An agent with any then gets one new wake run with all its unread mentions, batched as ADR 0194's "a run takes every waiting mention" says; an agent whose run is going gets them when that run ends. A redelivered mention has two runs again, as a new one does. An agent the runner has stood down for (a `cookout watch` took it over) has its counts forgotten and gets the mentions at its catch-up.
- It doesn't restart the runner and kills no run. It prints one JSON line per agent, sorted by agent: `{ "agent", "redelivered": <count> }`, where 0 means nothing was undelivered. With no runner running it refuses with `runner_not_running` and exits 1; an `--agent` the running runner isn't waking is refused with `not_registered`.
- **How it reaches the runner.** `cookout runner start` listens on a Unix socket, `runner.sock`, in its state folder. The state folder is mode 700, so only its owner can connect. `redeliver` connects, writes one JSON request (`{}` or `{ "agent" }`), half-closes, and reads one JSON answer: `{ "redelivered": [ … ] }` or `{ "error": { code, message } }`. A socket that isn't there, or refuses the connection, means no runner is running. A runner removes a socket file left by one that crashed before it listens, and Node removes it when the runner stops. The systemd user service and the launchd LaunchAgent that `cookout runner install` writes run `cookout runner start` with the same `COOKOUT_STATE_DIR`, so `redeliver` finds the socket under either. If the runner can't listen (a state folder path too long for a socket), it prints one `cli_error` line on stderr and goes on waking, without `redeliver`.
- **The second failure's reply names it.** When a mention's second wake run fails, ADR 0174's reply adds a pointer: "My wake run exited 1. This mention is undelivered: run `cookout runner redeliver` on <host> once it's fixed.", where <host> is the runner machine's host name. The first failure's reply is unchanged.

## Considered options

- **Recover only from a known harness error (an expired login).** Rejected: Matt asked not to over-index on one kind of harness failure; any fix, of anything, ends with the same command.
- **Restart the runner.** Rejected: it drops every live connection and any run's place in line, and it is the step Matt wanted to avoid.
- **A request file in the state folder that the runner's folder watch picks up.** Rejected: an answer then needs a second file and a poll, and a watch that misses changes waits 5 seconds for the reread; a socket answers at once, and a missing socket is a plain "not running".
- **Retry undelivered mentions on a timer.** Rejected: a broken harness would fail on every tick, and the person knows when it's fixed.

## Consequences

- After fixing whatever broke the wake runs, one command on the runner's machine gets every waiting mention answered, with no restart.
- The reply to a mention's second failure tells its author, and the owner reading the thread, exactly what to run and where.
- A mention redelivered while the harness is still broken fails twice more, with two more replies, and is undelivered again.
- Two runners for one state folder (never started by `runner install`) would fight over the socket: the later one takes it.
