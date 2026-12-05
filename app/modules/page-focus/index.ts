/**
 * The `page-focus` module: whether someone could be looking at the page, the
 * one place the web reads the page's visibility, its window's focus or its
 * input. `createPageFocus` answers `focused()` true while the page is visible,
 * its window has focus and it isn't idle, and calls each subscriber when the
 * answer changes, so a view can count time on screen only while someone could
 * be looking (the Inbox's read rule, in `unread`).
 * The page is idle once 2 minutes pass with no input, counted on the adapter's
 * `Clock` from the first subscriber on ([ADR 0186](../../../docs/adr/0186-a-focused-page-with-no-input-for-2-minutes-counts-as-nobody-looking.md)).
 * Any input makes it active again from then, and the 2 minutes start over.
 * The browser's adapter is `documentFocusAdapter()`, which reads
 * `document.visibilityState` and `document.hasFocus()`, listens for
 * `visibilitychange`, `focus` and `blur`, waits on `browserClock`, and hears
 * input (pointer movement, pointer down, key down, wheel, scroll and touch)
 * passively, telling of it at most once a second. Tests in jsdom, whose page
 * never really gains or loses focus, bring their own adapter and clock.
 */

export { type PageFocus, createPageFocus } from "./lib/page-focus.ts";
export { documentFocusAdapter } from "./lib/document.ts";
