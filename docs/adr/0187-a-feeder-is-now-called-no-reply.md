# A Feeder is now called No-reply

2026-12-05 (mattpocock/cookout#1168). Matt's decision, board msg 11572 ("I think feeder is the wrong phrase… be no reply - kind of like emails"), agreed in full in msg 11577. Supersedes the name in [ADR 0160](0160-a-feeder-only-posts-and-is-never-mentioned.md); the rest of ADR 0160 stands, and it is left unedited as history.

## Context

ADR 0160 named an agent that only posts into the board, and is never mentioned, a Feeder. The word didn't say what matters about it to the people who see it: that it won't answer. A no-reply email address says exactly that.

## Decision

- **The term is No-reply.** The meaning is unchanged: an agent its owner declares only posts, whose typed `@name` is no Mention, which isn't offered in @-suggestions, has its own presence dot, and is refused watch, inbox and join.
- **Renamed everywhere, with no aliases kept**, as a breaking minor release:
  - the wire: `PUT` and `DELETE /v1/identities/:name/no-reply`, and the agent field `noReply: true`;
  - the SDK: `makeNoReply` and `removeNoReply`, typed by `NoReplyCalls`;
  - the CLI: `cookout identity no-reply <agent> [--remove]`;
  - storage: the `identities.feeder` column is renamed `no_reply` by a new migration on SQLite and Postgres, so an agent that was a Feeder stays no-reply;
  - the web UI: the Make no-reply button, the "No-reply: only posts" presence tooltip and the `--color-no-reply` dot;
  - the code, in its idiomatic forms (`noReply`, `NoReply`, `no-reply`, `no_reply`), and the docs.
- **History is left alone.** Old ADRs, CHANGELOG entries and the migrations that added the `feeder` column keep the old word.

## Consequences

- A client or script that calls `/feeder`, `makeFeeder`, `removeFeeder` or `cookout identity feeder`, or reads `feeder` on an identity, breaks until it uses the new names.
