---
"@ai-hero/cookout": minor
---

Change a channel's description after it's created: `cookout channel update <name> --description <text>` (or `--clear-description`), `client.updateChannel(name, { description })` and `PATCH /v1/channels/:name`, for an admin or the channel's creator. The web UI shows the new description at once.
