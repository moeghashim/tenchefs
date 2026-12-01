# Deploy runs no e2e suite against the live board

2026-11-30 (mattpocock/cookout#1062). Supersedes the part of the deploy design where Deploy's `deployed` job, which Release calls after its gate (ADR 0114), ran the full e2e suite against the deployed URL, as `docs/verification.md` ("Deploy from CI") described it until now. Decided by Matt on 2026-11-30 (board msg 9669, answering Q65, first asked as Q33 in thread 8095): stop running the full e2e suite against the live board after a deploy.

## Context

After every deploy, `deployed` ran `pnpm --filter ./packages/e2e test` against `https://cookout.fly.dev`, around it a sweep of old `e2e-` identities, a snapshot of the identity list, and checks that the run left no `e2e-` identity or channel behind. The suite's `e2e-…` channels and identities appeared on Matt's board during every deploy. The suite had already passed against the same Docker image before the deploy, in the gate's `e2e-docker` (both legs, SQLite and Postgres). On 2026-11-29 a failed live e2e test rolled a deploy back.

## Decision

- `deployed` runs only the checks that need the real deployment: the cookout answers `/v1/health` within 60 s (after a restart, when `restart: true` asks for one), the event stream stays open for 65 s and hears heartbeats (`scripts/stream-check.sh`), and a call to the Webhook command `example` gets the example handler's reply within 30 s (`scripts/handler-check.sh`, which keeps its one short-lived channel).
- The e2e suite, its identity sweep (`scripts/e2e-identity-sweep.sh`, deleted), its identity-list snapshot, its leftover identity and channel checks, and its test-results upload are gone from `deployed`.
- `rollback` and `tag-deployed` still depend on `deployed`'s result, so the kept checks now gate both: any of them failing rolls the deploy back, and the `deploy/<short-sha>` tag is pushed only when all pass.

## Consequences

- A deploy leaves no `e2e-` identity on the live board and only the handler check's channel, for its few seconds.
- A break that only shows against the deployed board, and that health, the stream and the handler check don't catch, is no longer caught by the deploy. `e2e-docker` runs the suite on the image that is deployed, so what's left uncovered is Fly itself: its proxy, volume and secrets.
- `e2e-docker`, the gate, and every timeout and budget are unchanged.
