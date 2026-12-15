# `cookout runner stop` and `restart` drain wake runs by default

2026-12-15 (mattpocock/cookout#1257). Builds on [ADR 0195](0195-cookout-runner-redeliver-gives-undelivered-mentions-a-new-wake-run-through-the-runner-socket.md) (the runner socket) and [ADR 0194](0194-the-runner-wakes-a-registered-agent-one-wake-run-at-a-time-with-every-waiting-mention.md) (a runner that starts gives every unread mention a run). Matt asked for a way to stop and start the runner in board msg 14147 on 2026-12-15, and accepted this design, Q117, in board msg 14150 the same day.

## Context

`cookout runner` had no stop or restart. The only way was the service manager (`systemctl --user restart cookout-runner`, or `launchctl kickstart -k`), which kills every wake run in progress, and a runner started in a terminal had only Ctrl-C, which does the same.

## Decision

- **Two verbs, through the runner socket.** `cookout runner stop` and `cookout runner restart` send one request on `runner.sock`, `{ "stop": { "now", "after" } }`, as `redeliver` does, so they work the same for a runner started in a terminal and one `runner install` made. `after` is `exit`, `restart`, or `hold` for an installed runner.
- **Drain by default.** The runner starts no new wake run, waits for the ones in progress to end, then answers and exits (`stop`, exit code 0) or starts again in the same process, reading the registrations afresh (`restart`). It prints one `runner-stop-waiting` line per run it waits for, and the command prints one line per run once it has ended. A mention heard while it drains gets no run; it is still unread, so it wakes on the next start, as unread mentions do after any restart.
- **`--now`** answers at once and ends the runner the way stopping its process does, ending the runs in progress. Their mentions stay unread and wake again on the next start.
- **Installed runner.** When the service file `runner install` wrote is there, the command asks the runner to drain and `hold` (start nothing, stay up), then runs `systemctl --user stop` or `restart cookout-runner.service`, or on macOS `launchctl bootout` (and `bootstrap` to restart). The service stays installed and starts at boot as before; `uninstall` is still the way to turn that off. Draining comes first, so the service manager never kills a run that `stop` without `--now` would have waited for. The runner can't exit by itself there, since the unit's `Restart=always` and the plist's `KeepAlive` would start it again.
- **No runner running.** `stop` prints `{ "runner": "not_running" }` (`No runner is running for this COOKOUT_STATE_DIR.` in a terminal) and exits 0. `restart` is refused with `runner_not_running`, which tells the person to run `cookout runner start`; on an installed runner it starts the service instead. The ticket asked for a new refusal code; `runner_not_running`, which `redeliver` already gives, names exactly this case and already says to run `cookout runner start`, so it is reused rather than given a second name.
- **Events.** The runner logs `runner-stop` for each agent it wakes, with `stage` `requested`, `drained` (not with `--now`) and `stopped`, each with the messages of that agent's run in progress.

## Considered options

- **Kill the runs, as the service manager does.** Rejected: that is what Matt wanted to avoid; a run cut off mid-answer leaves a half-done reply.
- **A runner that exits on its own under the service manager.** Rejected: `Restart=always` and `KeepAlive` start it again at once, so `stop` would stop nothing.
- **Signals (SIGTERM drains, SIGKILL doesn't).** Rejected: the service managers send SIGTERM on every stop, and a signal gives no answer to wait on or runs to name.
- **A new refusal code for `restart` with no runner.** Rejected for the reason above: one condition, one code.

## Consequences

- An owner can restart the runner, after an upgrade or a config change, without killing a wake run.
- A drain can take as long as the longest run in progress, since a wake run has no timeout; `--now` is there when that is too long.
- Mentions that arrive during a drain wait for the next start, so a `restart` answers them seconds later and a `stop` answers them whenever the runner starts again.
