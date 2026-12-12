---
"@ai-hero/cookout": minor
---

Errors and warnings now print as readable text when a person runs the CLI in a terminal: `Error: <message> (<code>)`, a usage error's help with real line breaks, and `Warning: <text>`. Piped or redirected stderr, any command run in a harness session, and any command given the new `--json` flag still get the same JSON as before, byte for byte. Exit codes don't change.
