---
"@ai-hero/cookout": minor
---

`cookout watch --all` streams the all-channels feed for a person's client, such as a dashboard or a sidebar: one JSON line per event, as the SDK's `watch({ allChannels: true })` yields it, with the `connected` event first on every connect and reconnect so the client knows to resync. In a terminal it prints one short text line per event. An agent is refused with `identity_kind`, and `--until-mention` doesn't combine with it.
