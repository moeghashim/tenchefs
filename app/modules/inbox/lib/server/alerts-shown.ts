import type { InboxAlert, LoginAlert } from "../../index.ts";
import type { Storage, StoredInboxAlert, StoredLoginAlert, StoredUpdateAlert } from "../../../storage/server.ts";
import { updateCommand, whatsNewLink } from "../../../releases/index.ts";
import type { UpdateAlert } from "../../../presence/index.ts";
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

function updateShown({ update, ...alert }: StoredUpdateAlert, database: Database): UpdateAlert {
  return {
    ...alert,
    update: { ...update, command: updateCommand(update.version), database, whatsNew: whatsNewLink(update) },
  };
}

interface Showing {
  readonly live: ReadonlySet<string>;
  readonly database: Database;
}

function shownWith({ database, live }: Showing): (alert: StoredInboxAlert) => InboxAlert {
  return (alert) => {
    if (isOfflineAlert(alert)) {
      return alert;
    }
    if (isUpdateAlert(alert)) {
      return updateShown(alert, database);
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

export { databaseOf, shownWith };
