# An open channel keeps its threads' places

2026-12-13 (mattpocock/cookout#1216). Matt decided it on the board, msg 13556: "the threads keep jumping around as they get updated … the order of the threads should stay pretty stable even when they do get updated. And then only when there are new threads should they appear at the bottom." It changes a consequence of [ADR 0190](0190-a-channel-page-has-one-order-recently-active-paged-on-by-cursor.md) for the web UI, so it is recorded here.

## Context

ADR 0190 made recent activity a channel's only thread order, and the web UI sorted a channel page by it on every change, so a reply heard live moved its thread to the bottom. A person reading a channel saw the thread under their eyes jump away whenever someone replied to it.

## Decision

- **The order is taken when a channel opens.** On a first load, a reload, or coming back to a channel from another channel or view, the page lists its threads by recent activity, as ADR 0190 says.
- **While it stays open, a thread keeps its place.** A reply, an edit, a title, a close or a reopen changes only the thread's contents (reply count, unread marker, title, closed state).
- **A new thread goes last**, under the threads shown, whether heard live, posted by the person, or read on a link back, wherever recent activity would put it.
- **Older pages go first**, above the threads shown, as before.
- **The order lives in the board store.** A channel page's `ids` is the order shown; the selector no longer sorts. `channelPages.show` reads the page again sorted (`reopenNewest`), and a link back reads it again keeping places (`reloadNewest`).

## Considered options

- **Sorting in the channel view's component state.** Rejected: the ticket asks for the order in the view's external store (`docs/web-components.md`), and every reader of the page should see one order.
- **Re-sorting on a link back.** Rejected: the channel stayed open, so its threads keep their places; what the gap brought goes last.

## Consequences

- The server's order (ADR 0190) is unchanged: `cookout message list` and the API still move a replied thread to the end.
- The inbox and the thread view are unchanged.
- Tests that read an open channel after a reply see the thread where it was.
