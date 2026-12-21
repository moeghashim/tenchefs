import { Effect, Predicate } from "effect";
import type { InboxAlert, LoginAlert } from "../../index.ts";
import type { Storage, StoredInboxAlert, StoredLoginAlert, StoredUpdateAlert } from "../../../storage/server.ts";
import { updateCommand, whatsNewLink } from "../../../releases/index.ts";
import type { UpdateAlert } from "../../../presence/index.ts";
import { boardInstalled } from "../../../config/server.ts";
import { isOfflineAlert } from "../../index.ts";
import { isUpdateAlert } from "../../../presence/index.ts";

function loginShown(alert: StoredLoginAlert, live: ReadonlySet<string>): LoginAlert {
  const { login } = alert;
  if (login.kind === "admin act") {
    return { ...alert, login };
  }
  return { ...alert, login: { ...login, ended: !live.has(login.session) } };
}

type Database = UpdateAlert["update"]["database"];

interface Board {
  readonly database: Database;
  readonly inPlace: boolean;
}

function updateShown({ update, ...alert }: StoredUpdateAlert, { database, inPlace }: Board): UpdateAlert {
  const command = updateCommand(update.version);
  return { ...alert, update: { ...update, command, database, inPlace, whatsNew: whatsNewLink(update) } };
}

interface Showing extends Board {
  readonly live: ReadonlySet<string>;
}

function shownWith({ live, ...board }: Showing): (alert: StoredInboxAlert) => InboxAlert {
  return (alert) => {
    if (isOfflineAlert(alert)) {
      return alert;
    }
    if (isUpdateAlert(alert)) {
      return updateShown(alert, board);
    }
    return loginShown(alert, live);
  };
}

function databaseOf(storage: Storage["Service"]): Database {
  if (storage.database === "postgres") {
    return "postgres";
  }
  return "sqlite";
}

function boardOf(storage: Storage["Service"]): Effect.Effect<Board> {
  return Effect.map(Effect.orDie(boardInstalled), (inPlace) => ({ database: databaseOf(storage), inPlace }));
}

function isReachedUpdate(reached: (version: string) => boolean): (alert: StoredInboxAlert) => boolean {
  return (alert) =>
    isUpdateAlert(alert) && !alert.read && Predicate.isUndefined(alert.update.failed) && reached(alert.update.version);
}

export { type Board, boardOf, isReachedUpdate, shownWith };
