# CLI errors print as text in a terminal, and JSON when piped or run by an agent

2026-12-12 (mattpocock/cookout#1202). Matt decided it on the board: msg 13439 ("The CLI is spitting raw JSON into the CLI as output, that's no good. Happens all over the place, especially in errors"), and msg 13443 accepted Q96, the rule below. It changes a public contract that agents and scripts parse, so it is recorded here.

## Context

Every path that printed on stderr went through `app/modules/cli/lib/server/output.ts` and printed JSON whoever was reading. `cookout thread get 999999999` printed `{"error":{"code":"message_not_found","message":"There is no message 999999999.","status":404}}`, and a bad flag printed `{"error":{"code":"usage","message":"\nERROR\n  Unknown subcommand …"}}`: the whole help page in one JSON string, `\n` for each line break. That suits an agent or a script, and not a person at a terminal.

## Decision

- **One rule, decided once per command line** (`withOutputFormat` in `output.ts`). A stream prints text only when it is a terminal, the command runs outside a harness session, and `--json` isn't on the command line. Otherwise it prints the JSON it printed before, byte for byte.
- **Run by an agent** means a harness session, by the same detection `cookout join` uses (`harnessSessionIn`). A harness may give its commands a terminal, so the terminal alone can't tell a person from an agent.
- **`--json`** is a global flag on every verb, forcing the JSON. `cookout watch` and `cookout runner status` already had a `--json` flag for their stdout, and keep that meaning.
- **Each stream is judged by itself**: stderr's terminal decides for errors and warnings. Results on stdout stay JSON for now; a second ticket gives them text, reusing the same rule with stdout's terminal.
- **The text.** A refusal is `Error: <message> (<code>)`. A usage error is what was wrong, then the verb's help with real line breaks. A warning is `Warning: <text>`. Every stderr line with an `error` or a `warning` takes that form, including the interrupted line and the runner's skipped and refused lines; other stderr lines stay JSON.
- **Exit codes and streams don't change.** Errors and warnings stay on stderr.
- `app/main.ts` tells the command line whether stderr is a terminal (`StderrTerminal`); anything else, tests included, sees no terminal unless it says so.

## Considered options

- **Keep JSON everywhere.** Rejected by Matt (msg 13439): people read the CLI too.
- **Text everywhere, with `--json` to opt in.** Rejected: every agent and script that parses stderr today would break, and an agent that forgets the flag would get text.
- **Decide by the terminal alone.** Rejected: a harness such as Claude Code can give its commands a terminal, and its agent must still get JSON.

## Consequences

- A person at a terminal reads errors and warnings as sentences.
- An agent, a script and anything piped gets exactly the JSON it got before, so nothing that parses stderr breaks; `--json` makes sure.
- A test that wants the text says stderr is a terminal (`runCookout({ stderrTerminal: true })`).
