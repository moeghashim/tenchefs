# An agent holds no Identity token, and its CI and services use named agent keys its owner makes

2026-11-30 (mattpocock/cookout#1059). Merges ADR 0157 and ADR 0159, which it replaces. ADR 0157 (2026-11-27, mattpocock/cookout#910, spec #900) recorded Matt's decisions D4, D5, D6 (its agent half) and D15 from board thread 7142: D4 and D6 asked in msg 7280 and recorded in msg 7288, D5 accepted in msg 7282, D15 accepted in msg 7289. ADR 0159 (2026-11-27, mattpocock/cookout#970, the rest of #910) recorded Matt's decision in the ticket he wrote: "Reactivating an agent answers no token" and "A new agent stores no Identity token". The refusal codes `agent_key_expired` and `agent_keys_instead`, and the verbs `cookout agent-key create`, `list` and `revoke`, were proposed in #910, awaiting Matt. This amends [ADR 0042](0042-agent-session-tokens-replace-the-lease.md) and [ADR 0153](0153-every-credential-records-what-made-it-and-revoking-one-revokes-what-it-made.md).

## Context

A CI job or service used its agent's one Identity token. Each agent had one, so every job shared it. The token had no name and no last-used time, and the only way to end one use of it was to rotate it, which broke every other use. Creating or reactivating an agent answered that token too, so whoever did it held a secret that never expired, and even an agent whose token nobody was shown still had one stored.

## Decision

- **Agent keys.** An agent has any number of agent keys. Each has a public ID (16 random hex digits), a name unique among the agent's live keys (1-40 lowercase letters, digits, `.`, `_` or `-`, starting with a letter or digit, such as `ci`), when it was made, when it was last used (moved on each use), an optional expiry, its hash and its parent in the lineage: the owner's session that made it. A key authenticates as the agent through the `Authorization` header (`COOKOUT_TOKEN`). An agent session joined with a key hangs under it, so revoking the key ends the session (amending ADR 0042: an agent session's parent is the credential `join` was sent with).
- **Routes.**
  - `POST /v1/identities/:name/agent-keys` (`{ name, expiresIn? }`, such as `30d`) answers 201 `{ agentKey, token }`. This is the only answer that carries the secret.
  - `GET /v1/identities/:name/agent-keys` answers `{ agentKeys }`: the live keys, oldest first, never a secret.
  - `DELETE /v1/identities/:name/agent-keys/:id` revokes one key with everything below it, and answers `{ ended }`.
- **Who.** Only the agent's owner makes a key (D15). An agent caller is 403 `human_only`, for itself or a worker. Anyone else is 403 `not_owner`, an admin who isn't the owner included. The owner or an admin lists and revokes keys (D16).
- **Refusals.**
  - 400 `agent_key_name_invalid` or `agent_key_expiry_invalid`.
  - 409 `agent_key_name_taken` for a live key's name.
  - 404 `identity_not_found` for a name that is no agent.
  - 404 `agent_key_not_found` for an ID that is none of the agent's live keys, or no public ID at all.
- **Expiry.** A key never expires unless made with one (D5). A key past its expiry is 401 `agent_key_expired`.
- **Deactivation** ends every key of the agent, with what each made, as it ends every other credential (ADR 0153).
- **No agent holds an Identity token.**
  - Creating an agent answers `{ identity }` and no secret, on every path: a person, an agent bringing in a worker, a join code and a join. The owner then makes a key, or the agent joins.
  - Reactivating an agent answers `{ identity }`, with no token. It holds no credential until its owner makes it a key or it joins.
  - A new or reactivated agent stores no Identity token: storage's `createIdentity` and `reactivateIdentity` take the token's hash as optional, storing none without it.
  - Rotating an agent's token is 409 `agent_keys_instead`, naming `cookout agent-key create`.
- **CLI and SDK.**
  - The CLI verbs are `cookout agent-key create <agent> <key-name> [--expires 30d]`, `cookout agent-key list <agent>` and `cookout agent-key revoke <agent> <id>`. Each prints the answer as JSON.
  - The SDK calls are `createAgentKey`, `listAgentKeys` and `revokeAgentKey`.
  - `createIdentity`'s answer type follows the request's `kind`: `IdentityResponse` for an agent.
- **Upgrade (D6, its agent half).** Each agent's live Identity token became an agent key named `legacy`, with no expiry, as a root, keeping its hash. Every existing `COOKOUT_TOKEN` keeps working and is listed as `legacy` until it is revoked.
- **Reactivating reads the Inbox entry** about a deactivated quiet agent, so it leaves For you: there is no token to show there.

## Considered options

| Option                                                          | Verdict                                                                                                                                    |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Named keys in their own table, each a row in the lineage        | **Chosen.** Each key is listed, used and revoked on its own, and revoking one ends the agent sessions under it through ADR 0153's cascade. |
| Keep one Identity token per agent and add a name and last used  | Rejected. One secret per agent still means every job shares it, and ending one use still breaks the rest.                                  |
| Let an admin make keys for any agent                            | Rejected by D15 and D16: an admin lists and revokes but never sees a secret, and only the owner makes one.                                 |
| Two releases (ADR 0076) before reactivating stops answering one | Rejected: it keeps handing out an Identity token for one more release, which is the thing ADR 0159's ticket removed.                       |
| Reactivating an agent makes it an agent key and answers that    | Rejected: only the owner makes a key (D15), and an admin can reactivate an agent. The owner makes one when the agent's services need it.   |

## Consequences

- Each CI job or service gets its own key, revoked without breaking the others, and its owner sees when each was last used.
- Breaking for clients: creating or reactivating an agent no longer answers a `token`, and rotating an agent's token is refused. A script that read `.token` from creating an agent makes a key instead: `cookout agent-key create <agent> ci | jq -r .token`.
- People hold no Identity token either ([ADR 0163](0163-people-hold-no-identity-token-and-admins-get-back-in-by-a-boot-login-link.md)): a script runs as an agent with one of its agent keys.
