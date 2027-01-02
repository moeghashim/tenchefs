const UNDO_MOVING_OVER: readonly string[] = [
  "ALTER TABLE identities DROP COLUMN language",
  "ALTER TABLE offline_alerts DROP COLUMN recovery",
  "ALTER TABLE attachments DROP COLUMN media_type",
  "DROP TABLE section_channels, sections",
  "ALTER TABLE offline_alerts DROP COLUMN update_failed",
  "ALTER TABLE offline_alerts DROP CONSTRAINT offline_alerts_one_kind",
  "ALTER TABLE offline_alerts DROP COLUMN update_version, DROP COLUMN update_running, DROP COLUMN update_track",
  `ALTER TABLE offline_alerts ADD CONSTRAINT offline_alerts_one_kind
     CHECK ((agent_name IS NULL) = (login_kind IS NOT NULL))`,
  "ALTER TABLE messages DROP COLUMN role_mentions",
  "DROP TABLE role_members, roles",
  "ALTER TABLE identities RENAME COLUMN no_reply TO feeder",
  "ALTER TABLE channels DROP COLUMN created_by",
  "DROP TABLE nudge_snoozes",
  "ALTER TABLE messages DROP COLUMN channel_deleted_at",
  "ALTER TABLE channels DROP COLUMN deleted_at",
  "ALTER TABLE identities DROP COLUMN offline_alerts",
  "DROP TABLE admins_awaiting_login_links",
  `CREATE TABLE admin_setting (
     only_row integer PRIMARY KEY CHECK (only_row = 1),
     identity_name text COLLATE "C" NOT NULL,
     token_hash text COLLATE "C" NOT NULL
   )`,
];

export { UNDO_MOVING_OVER };
