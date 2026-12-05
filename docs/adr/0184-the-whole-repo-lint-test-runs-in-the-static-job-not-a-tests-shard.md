# The whole-repo lint test runs in the static job, not a tests shard

2026-12-04 (mattpocock/cookout#1151). Matt chose option (a) of Hazel's diagnosis on the board (2026-12-04, board msg 11435, answering msg 11212).

## Decision

- **`scripts/tests/lint-changed.test.ts` is the `whole-repo` Vitest project**, which only it is in (`vitest.config.ts`), and the `server` project leaves it out.
- **No `tests` shard runs it.** A shard leaves the project's files out of its timed split and passes `--project=!whole-repo`, by its file list and by Vitest's `--shard` fallback alike (`scripts/lib/unit-shards.ts`).
- **The `static` job runs it last**, as `pnpm check --job=whole-repo` (`pnpm test:whole-repo`). That check runs only on CI. A local `pnpm check`, `pnpm test` or `vitest related` runs it with the other unit tests, as before.
- **No test timeout, shard budget or retry changes.**

## Why

Four CI failures (#1135 twice, v1 at e9869b80, #1153) were spawn-based CLI runner and wake-run tests timing out at 5 s, always in `tests 6/6`, and each ran in the shard that also held `lint-changed.test.ts`. That file runs tsc, knip and oxlint over the whole repository, twice at once per test, for 23–34 s, and takes every core of the 4-core runner.

Hazel's measurements (board msg 11212):

- The wake-run tests have no hidden wait: the runner is on TestClock. Their time is two chained Node cold starts from TS source, the fake harness (about 0.3 s) and `node app/main.ts` (about 0.9 s), all CPU.
- #1135 run 47153698624, tests 6/6: lint-changed took 33.9 s, and the three wake-run-login tests 4.1, 4.9 and 5.2 s (the last timed out).
- v1 run 47154927923, tests 6/6: lint-changed took 28.1 s, and two runner-pickup tests timed out at 5.1 s.
- Green v1 run 47156897775, with lint-changed in another shard: wake-run-login took 9.0 s for its file (about 3 s a test), runner-pickup 4.3 s.
- Locally, next to lint-changed on an idle 4-core box, the wake tests go from 1.5–1.9 s to 2.8–3.0 s.

## Considered options

- **(b) A longer per-test timeout for the spawn-based tests**: not chosen. It hides the contention rather than removing it, and a timeout is Matt's call. It comes back to him, with evidence, if timeouts continue without lint-changed in the shards.
- **Making the CLI start faster** (a bundled CLI, a lazy `serve`, Node's compile cache): Hazel measured each at 15–35 % off a cold start, none enough on its own. Out of scope here.
