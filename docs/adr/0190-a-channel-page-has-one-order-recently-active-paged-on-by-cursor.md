# A channel page has one order, recently active, paged on by `cursor`

2026-12-07 (mattpocock/cookout#1180). Merges ADR 0180 and ADR 0182, which it replaces. ADR 0180 (2026-12-01, mattpocock/cookout#1114) made recently active the only thread order, by Matt's decision on the board (2026-12-01, board thread 10367, msgs 10385 and 10391). ADR 0182 (2026-12-03, mattpocock/cookout#1142) removed `before` from a channel page, by Matt's decision on the board (2026-12-03, board msg 10910, answering Q82 in board thread 10904: "Yep, it's garbage").

## Decision

- **One order.** A channel lists its threads by recent activity: the newest activity first, where a thread's activity is its newest live reply, or when it was posted if it has none, with ties broken by message ID. The page lists them oldest activity first, so the most recently active thread is last, by the message box.
- **Paged on by `cursor` only.** A page goes on from the previous page's `cursor`. `GET /v1/channels/:name/messages` takes `cursor` and `limit`, and storage's channel page request (`ChannelPageRequest`) is only that.
- **No `sort`.** `threadSorts`, `ThreadSort`, `ListMessagesQuery.sort`, the HTTP `sort` parameter and `cookout message list --sort` are gone, and so are the `posted` and `least-active` orders in storage. `cookout search --sort` is untouched: it orders search results, not threads.
- **No `before`.** `ListMessagesQuery.before`, the SDK's `before` on `listMessages`, the HTTP `before` query, `cookout message list --before` and storage's before page (in SQLite, Postgres and memory) are gone.
- **An HTTP `sort` or `before` is ignored**, like any unknown parameter: the page is the one without it.
- **Other `before`s stay.** The Inbox history's `before` and search's `before:` filter have their own readers and are untouched.
- **No release of grace.** Each went in one release, with a breaking-change note, and no deprecation path.

## Why

Matt: recently active is "the most useful and fits our mental model of 'threads as units of work'". A thread with news is the one to look at, so it belongs by the message box; an order by post time buries a live thread among finished ones, and a least-active order has no reader.

`before` was kept at first for one reader, the web UI's Inbox channel conversation, which showed the thread posted just before a new one. #1140 removed that, as it showed an unrelated "ghost" message. With no reader left, `before` was a second page order to build, test and explain for nobody.

## Considered options

- **Keeping `posted` and `least-active` as options**: rejected by Matt. Three orders are three things to build, test and explain for one that is used.
- **Keeping `before` for API callers**: rejected by Matt. No caller needs it.
- **A release that keeps `sort` or `before` and ignores it, before removing it**: rejected by Matt ("not to keep a release of grace for the old option"). This departs on purpose from [ADR 0076](0076-removing-a-response-field-takes-two-releases.md) for these request parameters.

## Consequences

- A reply moves its thread to the end of the page, on the server and, heard live, in the web UI. Tests that read a channel page see that order.
- The web UI reads one order and offers no sort menu (#1118 removed the `Sort threads` picker).
- On a link back, the web UI pages on with `cursor` until it reaches the least recent activity among the threads it shows, so every thread it showed is read again ([ADR 0068](0068-a-page-catches-up-by-reading-again.md)).
- An SDK caller passing `sort` or `before` fails to type check; one calling HTTP gets the most recently active page instead of an error.

Superseded in part on 2026-12-14 (mattpocock/cookout#1226, which merges in ADR 0197 of mattpocock/cookout#1216): the first Consequence holds on the server only. In the web UI, while a channel is open a thread keeps its place, a new thread goes at the bottom, and opening the channel again re-sorts it by recent activity (Matt, board msg 13556, 2026-12-13). The order shown lives in the board store; the server order is unchanged.
