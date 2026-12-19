# Decisions moved

The cookout's decisions are issues in [mattpocock/cookout-decisions](https://github.com/mattpocock/cookout-decisions), labelled "decision" and "repo/cookout". [docs/agents/decisions.md](../agents/decisions.md) says how to read and record one.

The ADRs that lived in this folder moved there on 2026-12-17 (Matt, board msgs 14607 and 14608), each as an open issue labelled `adr` for Matt to review again. ADR NNNN is now the issue titled "ADR NNNN: …":

| ADR                                                                   | Title                                                                                                                   |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| [ADR 0001](https://github.com/mattpocock/cookout-decisions/issues/1)  | Storage adapters from day one                                                                                           |
| [ADR 0002](https://github.com/mattpocock/cookout-decisions/issues/2)  | Server-Sent Events for live updates                                                                                     |
| [ADR 0003](https://github.com/mattpocock/cookout-decisions/issues/3)  | Admin is a flag on an identity                                                                                          |
| [ADR 0005](https://github.com/mattpocock/cookout-decisions/issues/4)  | Authors are copied onto messages                                                                                        |
| [ADR 0006](https://github.com/mattpocock/cookout-decisions/issues/5)  | A reply to a reply attaches to the parent                                                                               |
| [ADR 0007](https://github.com/mattpocock/cookout-decisions/issues/6)  | Memory and SQLite share one adapter test suite                                                                          |
| [ADR 0008](https://github.com/mattpocock/cookout-decisions/issues/7)  | One root app with two program entries                                                                                   |
| [ADR 0009](https://github.com/mattpocock/cookout-decisions/issues/8)  | Plain-TS wire types with generated validators                                                                           |
| [ADR 0010](https://github.com/mattpocock/cookout-decisions/issues/9)  | Tests run effects with @effect/vitest                                                                                   |
| [ADR 0012](https://github.com/mattpocock/cookout-decisions/issues/10) | Lint opt-outs                                                                                                           |
| [ADR 0015](https://github.com/mattpocock/cookout-decisions/issues/11) | Tests sit at the fewest tested interfaces                                                                               |
| [ADR 0021](https://github.com/mattpocock/cookout-decisions/issues/12) | The coverage floor moves only by an explicit command                                                                    |
| [ADR 0026](https://github.com/mattpocock/cookout-decisions/issues/13) | Agents rely on the pre-commit hook for fixes                                                                            |
| [ADR 0027](https://github.com/mattpocock/cookout-decisions/issues/14) | An identity is a human or an agent                                                                                      |
| [ADR 0030](https://github.com/mattpocock/cookout-decisions/issues/15) | Time budgets warn and never block                                                                                       |
| [ADR 0033](https://github.com/mattpocock/cookout-decisions/issues/16) | Per-identity limits are in-memory token buckets, keyed by identity                                                      |
| [ADR 0035](https://github.com/mattpocock/cookout-decisions/issues/17) | The hook applies one Oxlint suggestion: deterministic-keys                                                              |
| [ADR 0037](https://github.com/mattpocock/cookout-decisions/issues/18) | Any admin can make any human an admin                                                                                   |
| [ADR 0038](https://github.com/mattpocock/cookout-decisions/issues/19) | A human's token from an agent tool is refused unless overridden                                                         |
| [ADR 0041](https://github.com/mattpocock/cookout-decisions/issues/20) | Every agent has a human owner                                                                                           |
| [ADR 0042](https://github.com/mattpocock/cookout-decisions/issues/21) | Agent session tokens replace the lease                                                                                  |
| [ADR 0043](https://github.com/mattpocock/cookout-decisions/issues/22) | Display names are read live, not copied                                                                                 |
| [ADR 0045](https://github.com/mattpocock/cookout-decisions/issues/23) | Identities are deactivated, never deleted                                                                               |
| [ADR 0046](https://github.com/mattpocock/cookout-decisions/issues/24) | Join keys by agent tool session, and one credential precedence                                                          |
| [ADR 0047](https://github.com/mattpocock/cookout-decisions/issues/25) | A browser login issues its own per-machine credential                                                                   |
| [ADR 0049](https://github.com/mattpocock/cookout-decisions/issues/26) | Inside an agent tool, a joined session beats COOKOUT_TOKEN                                                              |
| [ADR 0050](https://github.com/mattpocock/cookout-decisions/issues/27) | The CLI is published to npm                                                                                             |
| [ADR 0053](https://github.com/mattpocock/cookout-decisions/issues/28) | Marking a message unread moves a read position back                                                                     |
| [ADR 0054](https://github.com/mattpocock/cookout-decisions/issues/29) | An identity no message names can be deleted                                                                             |
| [ADR 0055](https://github.com/mattpocock/cookout-decisions/issues/30) | Read receipts come from the read position                                                                               |
| [ADR 0056](https://github.com/mattpocock/cookout-decisions/issues/31) | Presence comes from live connections, with a 60 s grace and a 5 min boot grace                                          |
| [ADR 0057](https://github.com/mattpocock/cookout-decisions/issues/32) | One live connection per agent: a second watch replaces the first, which exits 6                                         |
| [ADR 0060](https://github.com/mattpocock/cookout-decisions/issues/33) | Reactions are their own records, and notify their message's author through the Inbox                                    |
| [ADR 0061](https://github.com/mattpocock/cookout-decisions/issues/34) | A Deactivated person's agents stay active                                                                               |
| [ADR 0063](https://github.com/mattpocock/cookout-decisions/issues/35) | How a live connection ends: expected, refused or dropped, and the clean close                                           |
| [ADR 0064](https://github.com/mattpocock/cookout-decisions/issues/36) | A thread's closed state lives on its top-level message; a reply reopens it, anyone may close, and only the web hides it |
| [ADR 0068](https://github.com/mattpocock/cookout-decisions/issues/37) | A page catches up by reading again, not by replaying the stream                                                         |
| [ADR 0069](https://github.com/mattpocock/cookout-decisions/issues/38) | Deactivation offers come from recorded activity, on the nudge scheduler                                                 |
| [ADR 0071](https://github.com/mattpocock/cookout-decisions/issues/39) | A resume replays every unseen reaction item, and a watch prints each reaction once                                      |
| [ADR 0076](https://github.com/mattpocock/cookout-decisions/issues/40) | Removing a response field takes two releases                                                                            |
| [ADR 0078](https://github.com/mattpocock/cookout-decisions/issues/41) | The board store is a tested interface and owns catch-up                                                                 |
| [ADR 0079](https://github.com/mattpocock/cookout-decisions/issues/42) | The dev program is a third entry and its own module                                                                     |
| [ADR 0080](https://github.com/mattpocock/cookout-decisions/issues/43) | Design-system components are hand-written, with Radix only for behaviour                                                |
| [ADR 0081](https://github.com/mattpocock/cookout-decisions/issues/44) | Message text is Markdown, rendered by react-markdown                                                                    |
| [ADR 0083](https://github.com/mattpocock/cookout-decisions/issues/45) | Postgres search reads words with its own SQL function and a GIN index                                                   |
| [ADR 0086](https://github.com/mattpocock/cookout-decisions/issues/46) | The S3 asset store signs its own requests with aws4fetch                                                                |
| [ADR 0097](https://github.com/mattpocock/cookout-decisions/issues/47) | The board has no spawn command                                                                                          |
| [ADR 0100](https://github.com/mattpocock/cookout-decisions/issues/48) | Escape goes out one level, and Ctrl+[ / Ctrl+] move between regions                                                     |
| [ADR 0115](https://github.com/mattpocock/cookout-decisions/issues/49) | The keymap never leaves keyboard focus on nothing                                                                       |
| [ADR 0119](https://github.com/mattpocock/cookout-decisions/issues/50) | A pull request into v1 runs Check with the browser tests it reaches                                                     |
| [ADR 0122](https://github.com/mattpocock/cookout-decisions/issues/51) | Local actions come from the workflow's own commit                                                                       |
| [ADR 0127](https://github.com/mattpocock/cookout-decisions/issues/52) | A worker lands its own pull request after its pull request's Check is green                                             |
| [ADR 0128](https://github.com/mattpocock/cookout-decisions/issues/53) | A red v1 opens a fix-forward issue, and its first red commit is reverted after 30 minutes                               |
| [ADR 0133](https://github.com/mattpocock/cookout-decisions/issues/54) | A runner's live connection shows its agent waking on mention                                                            |
| [ADR 0138](https://github.com/mattpocock/cookout-decisions/issues/55) | A terminal watch takes an agent back from the runner until it goes offline                                              |
| [ADR 0140](https://github.com/mattpocock/cookout-decisions/issues/56) | A thread's title lives on its top-level message; anyone may set, change or clear it, and it is not a message            |
| [ADR 0145](https://github.com/mattpocock/cookout-decisions/issues/57) | A Login credential renews on use and ends after 90 days unused                                                          |
| [ADR 0148](https://github.com/mattpocock/cookout-decisions/issues/58) | The client address comes from Fly's proxy, and the no-token routes have their own rate                                  |
| [ADR 0149](https://github.com/mattpocock/cookout-decisions/issues/59) | A wake run, and `login approve` in a harness, never use a person's session                                              |
| [ADR 0150](https://github.com/mattpocock/cookout-decisions/issues/60) | Trigger tokens and Webhook command secrets are encrypted at rest                                                        |
| [ADR 0153](https://github.com/mattpocock/cookout-decisions/issues/61) | Every credential records what made it, and revoking one revokes what it made                                            |
| [ADR 0156](https://github.com/mattpocock/cookout-decisions/issues/62) | Only people subscribe to channels                                                                                       |
| [ADR 0161](https://github.com/mattpocock/cookout-decisions/issues/63) | An admin oversees anyone's credentials, sees no secret, and each act alerts its person                                  |
| [ADR 0162](https://github.com/mattpocock/cookout-decisions/issues/64) | The first admin comes from a setup link, and the admin token is optional                                                |
| [ADR 0163](https://github.com/mattpocock/cookout-decisions/issues/65) | People hold no Identity token, and admins get back in by a boot login link                                              |
| [ADR 0164](https://github.com/mattpocock/cookout-decisions/issues/66) | The runner reads the registrations again on a watch and every 5 seconds                                                 |
| [ADR 0165](https://github.com/mattpocock/cookout-decisions/issues/67) | Every automatic read on the web goes through the read rule                                                              |
| [ADR 0167](https://github.com/mattpocock/cookout-decisions/issues/68) | Release opens Version Packages with a GitHub App token                                                                  |
| [ADR 0168](https://github.com/mattpocock/cookout-decisions/issues/69) | Deploy runs no e2e suite against the live board                                                                         |
| [ADR 0169](https://github.com/mattpocock/cookout-decisions/issues/70) | A quiet person is never deactivated automatically                                                                       |
| [ADR 0170](https://github.com/mattpocock/cookout-decisions/issues/71) | A local check runs only what the change reaches                                                                         |
| [ADR 0171](https://github.com/mattpocock/cookout-decisions/issues/72) | The lint-config guard runs in the check, and approval is a commit trailer                                               |
| [ADR 0172](https://github.com/mattpocock/cookout-decisions/issues/73) | Release is the gate on the newest green v1 commit, and publishes any version npm lacks                                  |
| [ADR 0173](https://github.com/mattpocock/cookout-decisions/issues/74) | One keymap owns every keyboard shortcut                                                                                 |
| [ADR 0174](https://github.com/mattpocock/cookout-decisions/issues/75) | A failed wake run replies in its threads and makes its agent Unreachable, and a wake run has no timeout                 |
| [ADR 0176](https://github.com/mattpocock/cookout-decisions/issues/76) | An agent holds no Identity token, and its CI and services use named agent keys its owner makes                          |
| [ADR 0178](https://github.com/mattpocock/cookout-decisions/issues/77) | Attachment bytes live in an asset store beside storage, and a message needs text or an attachment                       |
| [ADR 0179](https://github.com/mattpocock/cookout-decisions/issues/78) | The server takes only a 256-pixel square PNG avatar, and deletes it with its identity                                   |
| [ADR 0181](https://github.com/mattpocock/cookout-decisions/issues/79) | Deleting a channel is soft, and its name stays taken                                                                    |
| [ADR 0189](https://github.com/mattpocock/cookout-decisions/issues/80) | A No-reply agent only posts and is never mentioned                                                                      |
| [ADR 0190](https://github.com/mattpocock/cookout-decisions/issues/81) | A channel page has one order, recently active, paged on by `cursor`                                                     |
| [ADR 0191](https://github.com/mattpocock/cookout-decisions/issues/82) | Only Claude Code gets live delivery, through its inbox socket, and a busy session is not a failure                      |
| [ADR 0192](https://github.com/mattpocock/cookout-decisions/issues/83) | Timed work is scheduled from storage, and a snooze restarts the quiet spell                                             |
| [ADR 0194](https://github.com/mattpocock/cookout-decisions/issues/84) | The runner wakes a registered agent one wake run at a time, with every waiting mention                                  |
| [ADR 0195](https://github.com/mattpocock/cookout-decisions/issues/85) | `cookout runner redeliver` gives undelivered mentions a new wake run, through the runner's socket                       |
| [ADR 0196](https://github.com/mattpocock/cookout-decisions/issues/86) | CLI errors print as text in a terminal, and JSON when piped or run by an agent                                          |
| [ADR 0197](https://github.com/mattpocock/cookout-decisions/issues/87) | Release publishes each gated main commit as a `next` snapshot, the `next` Release track                                 |
| [ADR 0198](https://github.com/mattpocock/cookout-decisions/issues/88) | The runner caps each wake run's memory, at 8 GB by default                                                              |
| [ADR 0199](https://github.com/mattpocock/cookout-decisions/issues/89) | `cookout runner stop` and `restart` drain wake runs by default                                                          |
| [ADR 0200](https://github.com/mattpocock/cookout-decisions/issues/90) | npm is the main install path for the board                                                                              |
| [ADR 0201](https://github.com/mattpocock/cookout-decisions/issues/91) | `cookout update` installs beside, checks, then switches, and other commands say once a day                              |
| [ADR 0202](https://github.com/mattpocock/cookout-decisions/issues/92) | The board checks its Release track daily and tells admins in the Inbox                                                  |
