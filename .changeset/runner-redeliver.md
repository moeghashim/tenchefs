---
"@ai-hero/cookout": patch
---

`cookout runner redeliver [--agent <name>]` tells the running runner to give every undelivered mention (one whose two wake runs failed and is still unread) a new wake run, without a restart. The reply to a mention's second failed run now names the command and the machine to run it on.
