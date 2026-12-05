# A focused page with no input for 2 minutes counts as nobody looking

2026-12-05 (mattpocock/cookout#1167). Matt on the board (2026-12-05, board msg 11544): "I think I want a concept of idle. In other words, even if the window is focused, like if the user has not moved their mouse or interacted with the page in about two minutes, we should consider the page idle, and then not mark threads as read until the user becomes active again".

The read rule ([ADR 0165](0165-every-automatic-read-on-the-web-goes-through-the-read-rule.md)) counted time on screen while the page was visible and its window focused. A focused page nobody was looking at, left open on a desk, still marked each new reply read.

## Decision

- **The page is idle once 2 minutes pass with no input**, even while visible and focused. Input is pointer movement, pointer down, key down, wheel, scroll and touch. The 2 minutes are one named constant, `IDLE_AFTER_MILLIS` in `page-focus`.
- **While idle, nobody can be looking**: `PageFocus.focused()` answers false, so time on screen doesn't count toward the read rule, and a count already running stops there rather than finishing.
- **Any input makes the page active again**, and the read rule counts from then. Becoming active doesn't backdate the idle time.
- **Idleness lives in `page-focus`**, so `unread` keeps one question: can someone be looking? The browser adapter hears input passively, on the window in the capture phase, and tells of it at most once a second, so a mouse move doesn't wake a subscriber each time. The 2 minutes are counted on the adapter's `Clock`, so tests bring a hand clock and no real timers.

## Consequences

- **Coming back to a window without touching it reads nothing** until the first input: focus or visibility returning isn't input.
- **Idle counts only while something subscribes**: the 2 minutes start with the first subscriber and are forgotten when the last leaves.
- **"Idle" describes the page, not a domain term**, so GLOSSARY.md doesn't change.
