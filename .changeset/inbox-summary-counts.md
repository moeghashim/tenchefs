---
"@ai-hero/cookout": minor
---

Count the inbox without downloading it: `GET /v1/inbox/summary`, the SDK's `inboxSummary()` and `cookout inbox --summary` return `forYou` (the web's Inbox badge number), `activity`, the unread items by reason and a count of each notice list, with no message bodies. The server counts with the web's own code, so a badge built on it matches the web; the rules are in docs/agents.md.
