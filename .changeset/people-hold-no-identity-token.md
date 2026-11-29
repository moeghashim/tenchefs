---
"@ai-hero/cookout": minor
---

Breaking: people's Identity tokens stop working. The upgrade deletes every person's token, and a person's old token is now refused everywhere with 401 `token_unknown`, `POST /v1/session` included. Browsers and CLIs already logged in stay logged in: the sessions made with a token keep working. A person logs in with `cookout login` or Approve from another device on the web login page, which no longer has a token field; a script runs as an agent with one of its agent keys (`cookout agent-key create <agent> <key-name>`, set as `COOKOUT_TOKEN`). Agents' tokens are already their `legacy` agent keys and keep working.

- `cookout login --token` exits 1 with `token_login_gone`, saying to run `cookout login`, and `cookout identity rotate` is removed. `POST /v1/identities/:name/token` is always refused: a person with 409 `log_out_everywhere_instead` (use Log out everywhere, or `cookout logout --everywhere`), an agent with 409 `agent_keys_instead`. The SDK's `rotateToken` stays, typed `Promise<never>`.
- `COOKOUT_ADMIN_TOKEN` and `COOKOUT_ADMIN_NAME` are ignored: when either is set, `cookout serve` prints one warning line on stderr and starts. Unset them. The first boot after the upgrade prints one JSON line `{ "admin", "expiresAt", "loginLink" }` per admin, a one-time login link good for 15 minutes; a later boot prints none, and `cookout admin login-link <name>`, run where `cookout serve` runs, prints a fresh one.
- Creating a person (`createIdentity`, `POST /v1/identities`) answers `{ identity, loginLink }` with no token: the SDK type `IdentityWithLoginLinkResponse` replaces `IdentityWithTokenResponse`. `reactivateIdentity` answers `{ identity }` with no token, for a person as for an agent.
