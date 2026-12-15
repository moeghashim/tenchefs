# npm is the main install path for the board

2026-12-15 (mattpocock/cookout#1261, spec mattpocock/cookout#1259). Matt decided it on the board, in thread 14149: msg 14166 proposed making npm the main install path for the board as well as the CLI, and msg 14170 took his answer as yes to Q125; msg 14172 asked Q129, a `cookout board install` that makes the board a user service the way `cookout runner install` makes the runner one, and Matt accepted it in msg 14173 ("Yep, sounds good"). Msg 14186 put every board command under `board`, and msg 14192 (answering Q135) dropped the old names with no aliases, as cookout is pre-1.0.

## Context

Every host built the Docker image from a clone of the repo, while `@ai-hero/cookout` on npm already held the CLI, the server and the web UI. So the board people installed by hand wasn't the artifact everyone else ran, and nothing installed it as a service: `cookout serve` ran in the foreground only. The board keeps its data in one SQLite file, so an npm install needs no database server. The board's updates (#1259) install a new version with npm, which must then never need sudo.

## Decision

- **`npm i -g @ai-hero/cookout`, then `cookout board install`** is the main way to run a board, on a VPS or your own machine. Docker, Fly and Render stay as alternatives.
- **Every board command is under `cookout board`.** `cookout serve` is `cookout board start`, `cookout admin setup-link` and `admin login-link` are `cookout board setup-link` and `board login-link`, with no aliases.
- **`board install` reuses the runner's service code** (`user-service.ts`): a systemd user unit with linger on Linux and WSL2, a launchd agent on macOS, under a second name (`cookout-board.service`, `dev.cookout.board`). The unit runs `cookout board start` with `--port`, `--public-url` and the SQLite file in the `board` folder of the state folder, and `COOKOUT_RELEASE_TRACK` from `--track`. It holds the secrets key, kept in `board/secrets-key`, so the service file is mode 600.
- **It refuses with `npm_folder_unwritable`** when the user can't write the folder `npm i -g` installs into, naming the `npm config set prefix` command that fixes it, so a later update never needs sudo.
- **It prints the Caddy lines** for HTTPS on the public URL and sets up no Caddy, which needs root.
- **`board uninstall` keeps the data**: it removes only the service.

## Considered options

- **Docker as the main path.** Rejected (msg 14166): it needs a clone and a build, and an image can't update itself in place.
- **Keep the old names as aliases for a while.** Rejected (msg 14192): pre-1.0, so a changeset names the rename instead.
- **Set up Caddy too.** Rejected: it needs root, and the board runs as the user.

## Consequences

- A self-hoster runs the same package as every CLI user, with no root for the board.
- Every script, doc and deploy config that named `serve` or `admin` names `board start` or `board setup-link`; a command line with an old name is refused with `usage`.
- The update check and the in-place update of #1259 can rely on a board install whose npm folder the user can write.
