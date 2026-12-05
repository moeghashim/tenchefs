# Spawn-based CLI tests run a CLI bundled once per test run

2026-12-04 (mattpocock/cookout#1158, the follow-up to #1151 and [ADR 0184](0184-the-whole-repo-lint-test-runs-in-the-static-job-not-a-tests-shard.md)).

## Decision

- **The `server` Vitest project's global setup, `scripts/cli-test-setup.ts`, bundles `app/main.ts` and the fake wake command** (`app/modules/testing/lib/server/fake-wake-command.ts`) with tsdown, as `node_modules/.cache/cli-test-bundle/run-*/main.js` and `fake-wake-command.js`, and provides their paths to the tests as `cliBundle`.
- **Every test that spawns the cookout runs that bundle**, not the TypeScript source: `runCookoutBinary`, `watchCookoutBinary` and `signalWatchBinary`, the fake wake command the runner tests start, and the `cookout` commands the fake wake command runs in turn (it gets the bundle's path in its settings).
- **The bundle is built from the current source at the start of every test run**, into a folder of its own that teardown removes, and again on a watch-mode rerun. It is never committed, and a stale or another run's bundle is never used.
- **No test timeout, shard budget or retry changes.**

## Why

Every `tests` shard ran over its 90 s budget (95–154 s on #1157's Check run 47443414184), most of it in Node cold starts of the spawn-based CLI tests: the fake wake harness, then `node app/main.ts` from source, loading 1,100–1,800 modules each (Hazel, board msg 11212). A bundled CLI is one file that Node neither strips of types nor resolves module by module.

Measured on a 4-core box (#1158):

- A cold `cookout --version`: about 550 ms bundled against 720 ms from source (Hazel: 614 ms against 938 ms).
- The 15 spawn-based test files (`cli.test.ts`, `watch-signal.test.ts`, the `runner-*` and `wake-run-login` tests), 91 tests: 19.5 s from source against 16.7 s bundled, twice each.
- Building the bundle: about 0.3 s, once per run of the `server` project, also when the run has no spawn-based test.

## Considered options

- **The package's own `pnpm build` output (`dist/main.js`)**: not chosen. A test run can't tell whether `dist/` is current, and building it also builds the SDK's types and the web assets.
- **Sharing the web tests' server bundle** (`node_modules/.cache/web-test-server`): not chosen. The `web` and `server` projects set up side by side, and one folder built by both would race.
- **Building in CI only**: not chosen. A local run would spawn the source and a CI run the bundle, so they could differ.
