---
"@ai-hero/cookout": minor
---

`cookout update` updates the CLI to the newest version of its Release track: it installs the new version beside the old one, checks that its `cookout --version` runs, then switches the `npm i -g` install to it. `cookout update --track next` follows the `next` track from then on. Other commands print `cookout X is available: run cookout update` on stderr at most once a day, never in a wake run.
