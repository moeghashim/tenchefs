# The runner caps each wake run's memory, at 8 GB by default

2026-12-15 (mattpocock/cookout#1255). Amends [ADR 0194](0194-the-runner-wakes-a-registered-agent-one-wake-run-at-a-time-with-every-waiting-mention.md) (a run its memory cap stops spends its mentions' runs) and [ADR 0195](0195-cookout-runner-redeliver-gives-undelivered-mentions-a-new-wake-run-through-the-runner-socket.md) (such mentions are undelivered at once). Matt decided it on 2026-12-15 in board msg 14122 (cookout thread 14093): cap each wake run at 8 GB, configurable.

## Context

On 2026-12-15 one wake run (environment-design's) ran a script that grew to 30.7 GB. The runner gave a wake run no memory limit, so the VM ran out of memory: the kernel killed the whole `cookout-runner.service` at 10:17:59, and the WSL VM died at 11:46 and at 11:50. Each restart delivered the same mention again, the agent ran the script again, and the machine went down again. Every agent on the runner was out of reach for about two hours.

## Decision

- **A cap per wake run.** The runner starts each wake run under a memory cap, 8 GB unless `cookout runner start --wake-run-memory <size>` or `COOKOUT_WAKE_RUN_MEMORY` says otherwise. A size is a whole number of bytes, or of `K`, `M`, `G` or `T`, as systemd reads it. The cap covers the run's whole process tree: the harness and every command it runs.
- **How.** As it starts, the runner looks for `systemd-run` on its `PATH` and runs `systemd-run --user --scope --quiet -p MemoryMax=<cap> -p MemorySwapMax=0 -p OOMPolicy=kill -- true` once. When that succeeds, every wake command starts as `systemd-run` with those arguments, `--`, and the wake command, with `XDG_RUNTIME_DIR` and `DBUS_SESSION_BUS_ADDRESS` added to the run's environment when set, so `systemd-run --user` reaches the user's systemd. `--scope` keeps the run the runner's own child, with its stdin, output and folder. `MemorySwapMax=0` keeps a capped run from swapping the machine to a crawl instead. `OOMPolicy=kill` (added to the ticket's command line) ends the whole scope with SIGKILL when the kernel kills any process in it, so the runner can tell a run the cap stopped from one that failed: a capped run that ends by SIGKILL is the cap's.
- **Uncapped when it can't.** With no `systemd-run` (macOS, or `PATH` without it), or when the try fails (no systemd user session), runs start as before, uncapped. The runner logs one `wake-run-memory-uncapped` event for each registered agent as it starts, with the reason, not one per run.
- **What the cap's stop does.** The runner records the run's `exit` with exit code 137 and `reason: "memory-cap"`, replies in each mention's thread "My wake run went past its 8G memory cap and was stopped. This mention is undelivered: run `cookout runner redeliver` on <host> once it's fixed.", and reports the failure to the board as for any failed run. It starts no new run for those mentions by itself, as that is the loop that kept the machine down: it counts them as having had both their runs, so they are undelivered at once, and `cookout runner redeliver` brings them back. A later mention gets its own run, without them. Other agents' runs, and the runner, go on.

## Considered options

- **A cap on the runner's own service only** (`MemoryMax` in the unit `runner install` writes). Rejected: the kernel would still kill the whole runner, and every agent on it, for one run.
- **`ulimit -v` or `prlimit` on the wake command.** Rejected: it limits each process's address space, not the tree's memory, so a script's children escape it, and it fails allocations inside the harness rather than stopping the run.
- **Retrying a run the cap stopped, as a failed run is.** Rejected: the same mention would run the same script again, which is the loop of 2026-12-15.

## Consequences

- One run that grows past its cap loses only itself; the runner and the other agents carry on.
- On macOS, and on Linux without a systemd user session, nothing changes, and `cookout runner logs` says why.
- Out of scope: a limit on how many wake runs go at once across agents (mattpocock/cookout#1254, on ice).
