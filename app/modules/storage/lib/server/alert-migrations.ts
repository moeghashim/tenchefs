const KEPT_COLUMNS = `id, agent_name, owner_name, offline_reason, raised_at, read, back_online_at, trigger_message,
     trigger_status, trigger_error, login_kind, credential_id, session_kind, where_from, client_ip, admin_name,
     admin_act, made_via, acted_on_agent`;

const TRACK_CHECK = "CHECK (update_track IN ('latest', 'next'))";

const ONE_KIND = `CHECK (
       (agent_name IS NOT NULL) + (login_kind IS NOT NULL) + (update_version IS NOT NULL) = 1
     )`;

const UPDATE_ALERTS_MIGRATION = `CREATE TABLE offline_alerts_rebuilt (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     agent_name TEXT REFERENCES identities (name) ON DELETE CASCADE,
     owner_name TEXT NOT NULL REFERENCES identities (name) ON DELETE CASCADE,
     offline_reason TEXT,
     raised_at TEXT NOT NULL,
     read INTEGER NOT NULL CHECK (read IN (0, 1)),
     back_online_at TEXT,
     trigger_message INTEGER,
     trigger_status INTEGER,
     trigger_error TEXT,
     login_kind TEXT CHECK (login_kind IN ('new session', 'admin act')),
     credential_id TEXT,
     session_kind TEXT CHECK (session_kind IN ('web', 'cli')),
     where_from TEXT,
     client_ip TEXT,
     admin_name TEXT,
     admin_act TEXT,
     made_via TEXT CHECK (made_via IN ('login link')),
     acted_on_agent TEXT,
     update_version TEXT,
     update_running TEXT,
     update_track TEXT ${TRACK_CHECK},
     ${ONE_KIND}
   ) STRICT;
   INSERT INTO offline_alerts_rebuilt (${KEPT_COLUMNS}) SELECT ${KEPT_COLUMNS} FROM offline_alerts;
   DELETE FROM sqlite_sequence WHERE name = 'offline_alerts_rebuilt';
   INSERT INTO sqlite_sequence (name, seq) SELECT 'offline_alerts_rebuilt', seq FROM sqlite_sequence
     WHERE name = 'offline_alerts';
   DROP TABLE offline_alerts;
   ALTER TABLE offline_alerts_rebuilt RENAME TO offline_alerts;
   CREATE INDEX offline_alerts_by_owner ON offline_alerts (owner_name, id);`;

const POSTGRES_UPDATE_ALERTS_MIGRATION: readonly string[] = [
  "ALTER TABLE offline_alerts DROP CONSTRAINT offline_alerts_one_kind",
  'ALTER TABLE offline_alerts ADD COLUMN update_version text COLLATE "C"',
  'ALTER TABLE offline_alerts ADD COLUMN update_running text COLLATE "C"',
  `ALTER TABLE offline_alerts ADD COLUMN update_track text COLLATE "C" ${TRACK_CHECK}`,
  `ALTER TABLE offline_alerts ADD CONSTRAINT offline_alerts_one_kind CHECK (
     (agent_name IS NOT NULL)::int + (login_kind IS NOT NULL)::int + (update_version IS NOT NULL)::int = 1
   )`,
];

const FAILED_CHECK = "CHECK (update_failed IN ('rolled back', 'migrated'))";

const UPDATE_FAILED_MIGRATION = `ALTER TABLE offline_alerts ADD COLUMN update_failed TEXT ${FAILED_CHECK};`;

const ALERT_RECOVERY_MIGRATION = "ALTER TABLE offline_alerts ADD COLUMN recovery TEXT;";

export { ALERT_RECOVERY_MIGRATION, POSTGRES_UPDATE_ALERTS_MIGRATION, UPDATE_ALERTS_MIGRATION, UPDATE_FAILED_MIGRATION };
export { POSTGRES_LOGIN_ALERT_AGENT_MIGRATION } from "./login-alerts-migrations.ts";
