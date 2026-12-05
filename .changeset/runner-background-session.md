---
"@ai-hero/cookout": patch
---

The runner delivers a mention into a Claude Code session running as a background job, including one moved there from a terminal window that is still open. When a wake run's resume is refused because the session is running in the background, the runner treats the session as busy: it posts no "My wake run exited 1." reply and leaves the mention unread.
