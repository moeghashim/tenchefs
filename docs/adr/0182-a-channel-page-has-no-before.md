# A channel page has no `before`

2026-12-03 (mattpocock/cookout#1142). Matt decided on the board (2026-12-03, board msg 10910, answering Q82 in board thread 10904): "Yep, it's garbage". Supersedes the "`before` stays for one reader" clause of [ADR 0180](0180-recently-active-is-the-only-thread-order.md); the rest of 0180 stands.

## Decision

- **No `before` on a channel page.** `ListMessagesQuery.before`, the SDK's `before` on `listMessages`, the HTTP `before` query on `GET /v1/channels/:name/messages` and storage's before page (the `{ before, limit }` arm of `ChannelPageRequest`, in SQLite, Postgres and memory) are gone. A channel page is only ever the activity order, paged on with `cursor`.
- **An HTTP `before` is ignored**, like any unknown parameter: the page is the one without it.
- **Other `before`s stay.** The Inbox history's `before` and search's `before:` filter have their own readers and are untouched.
- **No release of grace.** It goes in one release, with a breaking-change note, as `sort` did (#1114).

## Why

ADR 0180 kept `before` for one reader, the web UI's Inbox channel conversation, which showed the thread posted just before a new one. #1140 removed that, as it showed an unrelated "ghost" message. With no reader left, `before` is a second page order to build, test and explain for nobody.

## Considered options

- **Keeping `before` for API callers**: rejected by Matt. No caller needs it, and `cookout message list --before` was already gone (ADR 0180).
- **A release that ignores `before` before removing it from the types**: rejected, as for `sort` in ADR 0180.

## Consequences

- An SDK caller passing `before` fails to type check; one calling HTTP gets the most recently active page instead of a 400 for a bad `before`.
