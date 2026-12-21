import { Command, Flag } from "effect/cli";
import { answered, stillJson } from "./output.ts";
import { boardInstall, boardUninstall } from "./board-service.ts";
import { loginLinkCommand, setupLinkCommand } from "./board-links.ts";
import { port, publicUrl, releaseTrack } from "../../../config/server.ts";
import { startCommand, startSyntax } from "./serve.ts";
import type { ServeLayers } from "./serve-stores.ts";
import { updateBoard } from "./board-update.ts";

const installCommand = Command.make(
  "install",
  {
    port: Flag.Int("port").pipe(Flag.withFallbackConfig(port), Flag.withDescription("The port it listens on (PORT).")),
    publicUrl: Flag.String("public-url").pipe(
      Flag.withFallbackConfig(publicUrl),
      Flag.withDescription("The address people and cloud workers reach it at (COOKOUT_PUBLIC_URL)."),
    ),
    track: Flag.Literals("track", ["latest", "next"]).pipe(
      Flag.withFallbackConfig(releaseTrack),
      Flag.withDescription("The Release track it follows (COOKOUT_RELEASE_TRACK): latest or next."),
    ),
  },
  (settings) => answered({ effect: boardInstall(settings), text: stillJson }),
).pipe(
  Command.withDescription(
    "Run the board as a service that starts at boot: write and enable one that runs `cookout board start` with " +
      "--port, --public-url and the SQLite file in the board folder of COOKOUT_STATE_DIR, with " +
      "COOKOUT_RELEASE_TRACK from --track (default latest), its output going to board.log there. A systemd user " +
      "unit with linger on (Linux, and WSL2 once systemd is on in /etc/wsl.conf) or a launchd LaunchAgent (macOS). " +
      "Refused with npm_folder_unwritable when your user can't write npm's global folder. It prints the Caddy " +
      "lines for HTTPS on the public URL and sets up no Caddy. Running it again is harmless.",
  ),
);

const boardUpdateCommand = Command.make(
  "update",
  {
    db: Flag.String("db").pipe(
      Flag.optional,
      Flag.withDescription(
        "The SQLite file, when DATABASE_URL is unset: board install's, in the board folder, unless given.",
      ),
    ),
    port: Flag.Int("port").pipe(
      Flag.withFallbackConfig(port),
      Flag.withDescription("The port the board listens on (PORT)."),
    ),
    version: Flag.String("version").pipe(
      Flag.optional,
      Flag.withDescription(
        "The version to install: the newest of the board's Release track (COOKOUT_RELEASE_TRACK) unless given.",
      ),
    ),
  },
  (settings) => answered({ effect: updateBoard(settings), text: stillJson }),
).pipe(
  Command.withDescription(
    "Update a board installed with cookout board install in place, as its update alert's Update button does: back " +
      "up its SQLite file to one backup beside it, install the new version with npm, restart the service and wait up " +
      "to 60 s for /v1/health to answer with the new version. If it doesn't, put the old version and the backup back " +
      "and restart again (update_rolled_back). On Postgres it takes no backup, and rolls back only when no migration " +
      "ran (update_kept_after_migration otherwise). Either failure shows in the admins' Inboxes once the board is back.",
  ),
);

const uninstallCommand = Command.make("uninstall", {}, () =>
  answered({ effect: boardUninstall, text: stillJson }),
).pipe(
  Command.withDescription(
    "Stop and remove the service board install made, keeping the board's data. With none there, it does nothing.",
  ),
);

const BOARD_DESCRIPTION =
  "Run a board: start its server, run it as a service, and print its setup and login links straight from its " +
  "store, where `cookout board start` runs, on the same database settings.";

const boardSyntax = Command.make("board").pipe(
  Command.withDescription(BOARD_DESCRIPTION),
  Command.withSubcommands([
    startSyntax,
    setupLinkCommand,
    loginLinkCommand,
    installCommand,
    uninstallCommand,
    boardUpdateCommand,
  ]),
);

type Start = ReturnType<typeof startCommand>;

type BoardCommand =
  typeof boardSyntax extends Command.Command<infer Name, infer Input, infer ContextInput, infer Failure, infer Needs>
    ? Command.Command<Name, Input, ContextInput, Command.Error<Start> | Failure, Command.Services<Start> | Needs>
    : never;

function boardCommand(layers: ServeLayers): BoardCommand {
  return Command.make("board").pipe(
    Command.withDescription(BOARD_DESCRIPTION),
    Command.withSubcommands([
      startCommand(layers),
      setupLinkCommand,
      loginLinkCommand,
      installCommand,
      uninstallCommand,
      boardUpdateCommand,
    ]),
  );
}

export { boardCommand, boardSyntax };
