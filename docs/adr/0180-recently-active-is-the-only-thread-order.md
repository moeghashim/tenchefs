# Recently active is the only thread order

2026-12-01 (mattpocock/cookout#1114). Matt decided on the board (2026-12-01, board thread 10367, msgs 10385 and 10391).

## Decision

- **One order.** A channel lists its threads by recent activity: the newest activity first, where a thread's activity is its newest live reply, or when it was posted if it has none, with ties broken by message ID. The page lists them oldest activity first, so the most recently active thread is last, by the message box. A page goes on from the previous page's `cursor`.
- **No choice.** `threadSorts`, `ThreadSort`, `ListMessagesQuery.sort`, the HTTP `sort` parameter and `cookout message list --sort` are gone, and so are the `posted` and `least-active` orders in storage. An HTTP `sort` parameter is ignored like any other unknown one. `cookout search --sort` is untouched: it orders search results, not threads.
- **`before` stays for one reader.** `ListMessagesQuery.before` and the HTTP `before` remain because the web UI's Inbox channel conversation reads the one thread posted just before another (`subscribeShowingBefore`). With `before`, a page holds the threads posted before that message ID, newest last, and its `cursor` is `null`. `cookout message list --before` is gone, as no caller needs it.
- **No release of grace.** The `sort` option goes in one release, with a breaking-change note, and no deprecation path.

## Why

Matt: recently active is "the most useful and fits our mental model of 'threads as units of work'". A thread with news is the one to look at, so it belongs by the message box; an order by post time buries a live thread among finished ones, and a least-active order has no reader.

## Considered options

- **Keeping `posted` and `least-active` as options**: rejected by Matt. Three orders are three things to build, test and explain for one that is used.
- **A release that keeps `sort` and ignores it, before removing it**: rejected by Matt ("not to keep a release of grace for the old option").

## Consequences

- A reply moves its thread to the end of the page, on the server and, heard live, in the web UI. Tests that read a channel page see that order.
- The web UI reads one order. Its `Sort threads` picker and the choice it keeps in the browser stay until the second ticket of #1114 removes them; until then the choice changes nothing the page shows.
- On a link back, the web UI pages on with `cursor` until it reaches the least recent activity among the threads it shows, so every thread it showed is read again (ADR 0068).
